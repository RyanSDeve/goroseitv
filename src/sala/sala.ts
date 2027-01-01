// A sala de verdade: guarda, chama a regra e envia. Nada é registrado em log (SDP, IP e apelido ficam fora).
import { DurableObject } from 'cloudflare:workers';
import { limparApelido } from '../regras/apelido';
import { FECHAMENTO, lerDoNavegador, type Mensagem, type MensagemDaSala, VERSAO } from '../regras/protocolo';
import { PRAZO_DE_VOLTA_MS, podeVoltar, type Registro } from '../regras/retorno';
import { entrar, MAXIMO_NA_SALA, retomar, type Sala as Retrato, sair, trocarApelido } from '../regras/sala';
import { podeSinalizar } from '../regras/sinais';
import { assistir, mudarEstado, parar, transmitir, visaoPara } from '../regras/transmissao';
import { type Anexo, lerAnexo, ligacoes, limitesDe, paradas, salaDe } from './presenca';

const ESQUEMA = 2; // 2: a tabela `retorno`
const MAXIMO_DE_SOCKETS = 40;

function enviar(socket: WebSocket, mensagem: MensagemDaSala): void {
  try {
    socket.send(JSON.stringify(mensagem));
  } catch {
    // Já está fechando: a saída dele chega pelo evento.
  }
}

export interface Ambiente {
  SALA: DurableObjectNamespace<Sala>;
  VERSAO: WorkerVersionMetadata;
  SEM_SINAL_S?: string; // só as provas mudam os prazos
  SEM_ENTRAR_S?: string;
  VOLTA_S?: string;
}

export class Sala extends DurableObject<Ambiente> {
  private readonly sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Ambiente) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (chave TEXT PRIMARY KEY, valor TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS contagem (nome TEXT PRIMARY KEY, total INTEGER)');
    // A chave de cada um e até quando ela vale. Fica em disco porque a memória some na hibernação.
    this.sql.exec('CREATE TABLE IF NOT EXISTS retorno (id TEXT PRIMARY KEY, chave TEXT, ate INTEGER)');
    this.sql.exec("INSERT OR IGNORE INTO meta (chave, valor) VALUES ('esquema', ?)", String(ESQUEMA));
    this.sql.exec("UPDATE meta SET valor = ? WHERE chave = 'esquema' AND valor = '1'", String(ESQUEMA));
  }

  fetch(pedido: Request): Response | Promise<Response> {
    const { pathname, origin } = new URL(pedido.url);
    if (pathname === '/api/saude' && pedido.method === 'GET') return this.saude();
    if (pathname !== '/api/ws') return new Response(null, { status: 404 });
    if (pedido.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 });
    if (pedido.headers.get('Origin') !== origin) return new Response(null, { status: 403 });
    if (this.ctx.getWebSockets().length >= MAXIMO_DE_SOCKETS) return new Response(null, { status: 503 });
    return this.abrir();
  }

  webSocketMessage(socket: WebSocket, recebido: string | ArrayBuffer): void {
    const anexo = lerAnexo(socket);
    if (!anexo) return; // já saiu: o que ainda chegar é ignorado
    const mensagem = typeof recebido === 'string' ? lerDoNavegador(recebido) : null;
    if (!mensagem) this.tirar(socket, FECHAMENTO.invalida);
    else if (mensagem.tipo === 'entrar') this.entrar(socket, anexo, mensagem);
    else if (!anexo.pessoa) this.tirar(socket, FECHAMENTO.invalida);
    else this.agir(socket, anexo.id, mensagem);
  }

  // O que só faz quem já entrou.
  private agir(socket: WebSocket, id: string, mensagem: Exclude<Mensagem, { tipo: 'entrar' }>): void {
    const antes = salaDe(ligacoes(this.ctx));
    switch (mensagem.tipo) {
      case 'apelido': {
        const apelido = limparApelido(mensagem.apelido);
        if (!apelido) enviar(socket, { tipo: 'recusa', motivo: 'apelido' });
        else this.publicar(antes, trocarApelido(antes, id, apelido));
        break;
      }
      case 'transmitir': {
        const { sala, recusa } = transmitir(antes, id, { som: mensagem.som, agora: Date.now() });
        if (recusa) enviar(socket, { tipo: 'recusa', motivo: recusa });
        this.publicar(antes, sala);
        break;
      }
      case 'estado':
        this.publicar(antes, mudarEstado(antes, id, mensagem.estado));
        break;
      case 'parar':
        this.publicar(antes, parar(antes, id));
        break;
      case 'assistir':
        this.publicar(antes, assistir(antes, id, mensagem.vendo));
        break;
      case 'sinal': {
        // ÁREA CRÍTICA. O `de` é o desta ligação. Recusado some em silêncio: corrida ao sair é normal.
        const { para, conexao, dados } = mensagem;
        if (!podeSinalizar(antes, { de: id, para, conexao })) break;
        const destino = ligacoes(this.ctx).find(({ anexo }) => anexo.id === para);
        if (destino) enviar(destino.socket, { tipo: 'sinal', de: id, conexao, dados });
        break;
      }
    }
  }

  // ÁREA CRÍTICA: quem volta como quem.
  private entrar(socket: WebSocket, anexo: Anexo, mensagem: Extract<Mensagem, { tipo: 'entrar' }>): void {
    const apelido = limparApelido(mensagem.apelido);
    if (mensagem.versao !== VERSAO) {
      this.tirar(socket, FECHAMENTO.versaoAntiga);
      return;
    }
    if (!apelido) {
      this.tirar(socket, FECHAMENTO.invalida);
      return;
    }
    if (anexo.pessoa) return; // já entrou: repetir não muda nada, nem troca de identidade

    const agora = Date.now();
    this.limparRetornos(agora);
    const { volta } = mensagem;
    // Volta inválida ou vencida entra como pessoa nova, sem dizer por quê.
    const voltou = volta && podeVoltar(this.registro(volta.id), { chave: volta.chave, agora }) ? volta.id : null;
    const id = voltou ?? anexo.id;
    const antes = salaDe(ligacoes(this.ctx));
    const velha = ligacoes(this.ctx).find((l) => l.anexo.id === id && l.anexo.pessoa);
    let depois: Retrato;
    if (velha) {
      // O anexo velho sai antes: o que ele ainda mandar, ou o fechamento dele, não toca no lugar.
      velha.socket.serializeAttachment(null);
      velha.socket.close(FECHAMENTO.sumiu);
      depois = retomar(antes, id, apelido);
      const pessoa = depois.find((p) => p.id === id) ?? null;
      socket.serializeAttachment({ ...anexo, id, pessoa } satisfies Anexo);
    } else {
      const entrada = entrar(antes, { id, apelido, aparelho: mensagem.aparelho, agora });
      if (entrada.recusa) {
        this.tirar(socket, FECHAMENTO.semLugar);
        return;
      }
      depois = entrada.sala;
      socket.serializeAttachment({ ...anexo, id } satisfies Anexo);
    }
    if (voltou) this.sql.exec('UPDATE retorno SET ate = NULL WHERE id = ?', id);
    else this.sql.exec('INSERT INTO retorno (id, chave, ate) VALUES (?, ?, NULL)', id, crypto.randomUUID());
    this.publicar(antes, depois, voltou);
  }

  private registro(id: string): Registro | null {
    const [linha] = this.sql
      .exec<{ chave: string; ate: number | null }>('SELECT chave, ate FROM retorno WHERE id = ?', id)
      .toArray();
    return linha ?? null;
  }

  private prazoDeVolta(): number {
    const segundos = Number(this.env.VOLTA_S);
    return segundos > 0 ? segundos * 1000 : PRAZO_DE_VOLTA_MS;
  }

  // Apaga os vencidos. Quem sumiu sem a sala ver fechar (publicação nova) ganha o prazo a partir de agora.
  private limparRetornos(agora: number): void {
    this.sql.exec('DELETE FROM retorno WHERE ate <= ?', agora);
    const ligados = new Set(salaDe(ligacoes(this.ctx)).map((p) => p.id));
    for (const { id } of this.sql.exec<{ id: string }>('SELECT id FROM retorno WHERE ate IS NULL').toArray()) {
      if (!ligados.has(id)) this.sql.exec('UPDATE retorno SET ate = ? WHERE id = ?', agora + this.prazoDeVolta(), id);
    }
  }

  webSocketClose(socket: WebSocket): void {
    this.remover(socket);
    socket.close(1000); // responde ao fechamento; sem isto o outro lado fica esperando
  }

  webSocketError(socket: WebSocket): void {
    this.remover(socket);
  }

  // Roda enquanto houver alguém ligado; o intervalo é o prazo mais curto, o de quem não mandou `entrar`.
  async alarm(): Promise<void> {
    const agora = Date.now();
    const limites = limitesDe(this.env);
    const sumiram = paradas(this.ctx, agora, limites).map(({ socket }) => socket);
    this.remover(...sumiram);
    for (const socket of sumiram) socket.close(FECHAMENTO.sumiu);
    if (ligacoes(this.ctx).length) await this.ctx.storage.setAlarm(agora + limites.semEntrar);
  }

  // Tira da sala na hora, sem esperar o evento de fechamento.
  private tirar(socket: WebSocket, codigo: number): void {
    this.remover(socket);
    socket.close(codigo);
  }

  // O anexo é limpo antes de montar a sala nova: o socket que sai ainda aparece em getWebSockets().
  private remover(...saindo: WebSocket[]): void {
    const antes = salaDe(ligacoes(this.ctx));
    let depois = antes;
    for (const socket of saindo) {
      const anexo = lerAnexo(socket);
      if (!anexo) continue;
      socket.serializeAttachment(null);
      depois = sair(depois, anexo.id);
      if (anexo.pessoa) {
        this.sql.exec('UPDATE retorno SET ate = ? WHERE id = ?', Date.now() + this.prazoDeVolta(), anexo.id);
      }
    }
    this.publicar(antes, depois);
  }

  // Grava os anexos que mudaram e manda a cada um o seu retrato, só se mudou. Quem voltou recebe sempre.
  private publicar(antes: Retrato, depois: Retrato, voltou: string | null = null): void {
    for (const { socket, anexo } of ligacoes(this.ctx)) {
      const pessoa = depois.find((p) => p.id === anexo.id);
      if (!pessoa) continue;
      const era = antes.find((p) => p.id === anexo.id);
      if (pessoa !== era) socket.serializeAttachment({ ...anexo, pessoa } satisfies Anexo);
      if (pessoa.fase === 'fila') {
        if (!era || pessoa.id === voltou) enviar(socket, { tipo: 'cheia', max: MAXIMO_NA_SALA });
        continue;
      }
      const visao = visaoPara(depois, pessoa.id);
      // Quem acabou de sair da fila recebe o retrato mesmo que esteja vazio como antes.
      const igual = era?.fase === 'sala' && JSON.stringify(visao) === JSON.stringify(visaoPara(antes, pessoa.id));
      if (igual && pessoa.id !== voltou) continue;
      enviar(socket, { tipo: 'sala', visao });
      // A chave vai só para a própria pessoa, quando ela ganha o lugar; quem voltou já a tem.
      if (era?.fase !== 'sala' && pessoa.id !== voltou) {
        const chave = this.registro(pessoa.id)?.chave;
        if (chave) enviar(socket, { tipo: 'chave', chave });
      }
    }
  }

  private async abrir(): Promise<Response> {
    const [cliente, servidor] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ id: crypto.randomUUID(), abriu: Date.now(), pessoa: null } satisfies Anexo);
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + limitesDe(this.env).semEntrar);
    }
    this.sql.exec(
      "INSERT INTO contagem (nome, total) VALUES ('aberturas', 1) ON CONFLICT (nome) DO UPDATE SET total = total + 1",
    );
    return new Response(null, { status: 101, webSocket: cliente });
  }

  private saude(): Response {
    const meta = this.sql.exec<{ valor: string }>("SELECT valor FROM meta WHERE chave = 'esquema'").one();
    const [contagem] = this.sql
      .exec<{ total: number }>("SELECT total FROM contagem WHERE nome = 'aberturas'")
      .toArray();
    return Response.json({
      ok: true,
      versao: this.env.VERSAO.id,
      esquema: Number(meta.valor),
      aberturas: contagem?.total ?? 0,
    });
  }
}
