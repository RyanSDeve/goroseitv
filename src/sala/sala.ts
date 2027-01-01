// A sala de verdade: guarda, chama a regra e envia. Nada é registrado em log (SDP, IP e apelido ficam fora).
import { DurableObject } from 'cloudflare:workers';
import { limparApelido } from '../regras/apelido';
import { FECHAMENTO, lerDoNavegador, type Mensagem, type MensagemDaSala, VERSAO } from '../regras/protocolo';
import { entrar, MAXIMO_NA_SALA, type Sala as Retrato, sair, trocarApelido } from '../regras/sala';
import { podeSinalizar } from '../regras/sinais';
import { assistir, parar, transmitir, visaoPara } from '../regras/transmissao';
import { type Anexo, lerAnexo, ligacoes, limitesDe, paradas, salaDe } from './presenca';

const ESQUEMA = 1;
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
}

export class Sala extends DurableObject<Ambiente> {
  private readonly sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Ambiente) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'q'));
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta (chave TEXT PRIMARY KEY, valor TEXT)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS contagem (nome TEXT PRIMARY KEY, total INTEGER)');
    this.sql.exec("INSERT OR IGNORE INTO meta (chave, valor) VALUES ('esquema', ?)", String(ESQUEMA));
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

  private entrar(socket: WebSocket, anexo: Anexo, mensagem: Extract<Mensagem, { tipo: 'entrar' }>): void {
    const apelido = limparApelido(mensagem.apelido);
    if (mensagem.versao !== VERSAO) this.tirar(socket, FECHAMENTO.versaoAntiga);
    else if (!apelido) this.tirar(socket, FECHAMENTO.invalida);
    else {
      const antes = salaDe(ligacoes(this.ctx));
      const chegada = { id: anexo.id, apelido, aparelho: mensagem.aparelho, agora: Date.now() };
      const { sala, recusa } = entrar(antes, chegada);
      if (recusa) this.tirar(socket, FECHAMENTO.semLugar);
      else this.publicar(antes, sala);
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
    }
    this.publicar(antes, depois);
  }

  // Grava os anexos que mudaram e manda a cada um o seu retrato, só se mudou.
  private publicar(antes: Retrato, depois: Retrato): void {
    for (const { socket, anexo } of ligacoes(this.ctx)) {
      const pessoa = depois.find((p) => p.id === anexo.id);
      if (!pessoa) continue;
      const era = antes.find((p) => p.id === anexo.id);
      if (pessoa !== era) socket.serializeAttachment({ ...anexo, pessoa } satisfies Anexo);
      if (pessoa.fase === 'fila') {
        if (!era) enviar(socket, { tipo: 'cheia', max: MAXIMO_NA_SALA });
        continue;
      }
      const visao = visaoPara(depois, pessoa.id);
      // Quem acabou de sair da fila recebe o retrato mesmo que esteja vazio como antes.
      if (era?.fase === 'sala' && JSON.stringify(visao) === JSON.stringify(visaoPara(antes, pessoa.id))) continue;
      enviar(socket, { tipo: 'sala', visao });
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
