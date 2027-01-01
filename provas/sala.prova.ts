// biome-ignore-all lint/suspicious/noExplicitAny: o JSON da sala é conferido pelas asserções das provas
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { chaveDe, type Cliente, entrar, fecharTodos, ligar, ligarCru, statusDaLigacao } from './cliente';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-sala-'));
let endereco: string;

async function levantar(nome: string, variaveis = {}) {
  endereco = await subir({
    variaveis,
    pasta: 'dist/site',
    porta: await portaLivre(),
    estado: join(temporaria, nome, 'estado'),
    registro: join(temporaria, nome, 'registro'),
  });
}

// A sala é uma só: cada teste começa com ela vazia.
afterEach(async () => {
  await fecharTodos();
  await new Promise((pronto) => setTimeout(pronto, 300));
});

afterAll(() => rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

const nomes = (lista: { apelido: string }[]) => lista.map((p) => p.apelido);

type Pessoa = Cliente & { id: string };

async function entrarVarios(quantos: number): Promise<Pessoa[]> {
  const pessoas = [];
  for (let i = 1; i <= quantos; i++) pessoas.push(await entrar(endereco, `p${i}`));
  return pessoas;
}

describe('com os tempos de verdade', () => {
  beforeAll(() => levantar('padrao'));
  afterAll(parar);

  test('quatro entram só com apelido, e o id é do servidor', async () => {
    const pessoas = [];
    for (const apelido of ['Kaio', '  Jô\n', 'Nina', 'Léo']) pessoas.push(await entrar(endereco, apelido));

    const visoes = await Promise.all(pessoas.map((p) => p.visao()));
    expect(visoes.map((v) => v.voce.apelido)).toEqual(['Kaio', 'Jô', 'Nina', 'Léo']);
    expect(new Set(pessoas.map((p) => p.id)).size).toBe(4);
    for (const v of visoes) expect(v).toMatchObject({ voce: { noAr: false }, transmissoes: [], plateia: [] });
  });

  test('quem transmite aparece para os outros, e o celular não transmite', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    const nina = await entrar(endereco, 'Nina', 'celular');

    kaio.enviar({ tipo: 'transmitir', som: false });
    expect((await kaio.visao((v) => v.voce.noAr)).transmissoes).toEqual([]);
    const vista = await nina.visao((v) => v.transmissoes.length === 1);
    const noAr = { desde: expect.any(Number), som: false, estado: 'normal' };
    expect(vista.transmissoes).toEqual([{ id: kaio.id, apelido: 'Kaio', ...noAr }]);

    nina.enviar({ tipo: 'transmitir', som: false });
    expect(await nina.ate((m) => m.tipo === 'recusa')).toEqual({ tipo: 'recusa', motivo: 'celular' });

    kaio.enviar({ tipo: 'parar' });
    await nina.visao((v) => v.transmissoes.length === 0);
  });

  test('só quem transmite recebe a plateia, e cada um só recebe o que mudou', async () => {
    const [kaio, nina, leo] = await entrarVarios(3);
    kaio?.enviar({ tipo: 'transmitir', som: false });
    await nina?.visao((v) => v.transmissoes.length === 1);
    nina?.enviar({ tipo: 'assistir', vendo: [{ id: kaio?.id, conexao: 'c1' }] });
    const vista = await kaio?.visao((v) => v.plateia.length === 1);
    expect(vista?.plateia).toEqual([{ id: nina?.id, apelido: 'p2', conexao: 'c1' }]);

    // Ninguém vê a lista de conectados: um espectador trocar de apelido não avisa o outro.
    const antes = leo?.mensagens.length ?? 0;
    nina?.enviar({ tipo: 'apelido', apelido: 'Nina' });
    await kaio?.visao((v) => v.plateia[0]?.apelido === 'Nina');
    kaio?.enviar({ tipo: 'apelido', apelido: 'Kaio' });
    await leo?.visao((v) => v.transmissoes[0]?.apelido === 'Kaio');
    expect(leo?.mensagens.slice(antes)).toHaveLength(1);

    // Além do retrato, cada um só recebe a própria chave.
    for (const espectador of [nina, leo]) {
      for (const m of espectador?.mensagens ?? []) {
        if (m.tipo !== 'chave') expect(m.visao.plateia).toEqual([]);
      }
    }
  });

  test('apelido grande e quatro vídeos cabem no que o servidor guarda', async () => {
    const pessoas = await entrarVarios(5);
    const [ultimo, ...transmissores] = pessoas;
    for (const t of transmissores) t.enviar({ tipo: 'transmitir', som: false });
    await ultimo?.visao((v) => v.transmissoes.length === 4);

    const apelido = '👨‍👩‍👧‍👦'.repeat(20);
    ultimo?.enviar({ tipo: 'apelido', apelido });
    const vendo = transmissores.map((t, i) => ({ id: t.id, conexao: `${i}`.repeat(36) }));
    ultimo?.enviar({ tipo: 'assistir', vendo });
    const vista = await transmissores[3]?.visao((v) => v.plateia.length === 1);
    expect(vista?.plateia[0].apelido).toBe(apelido);
  });

  test('o 11º espera e o 21º não tem lugar', async () => {
    await entrarVarios(10);
    const fila = [];
    for (let i = 11; i <= 20; i++) fila.push(await entrar(endereco, `p${i}`));
    expect(fila[0]?.mensagens).toEqual([{ tipo: 'cheia', max: 10 }]);

    const sobra = await ligar(endereco);
    sobra.enviar({ tipo: 'entrar', versao: 2, apelido: 'p21', aparelho: 'pc' });
    expect(await sobra.fechamento).toBe(4009);
  });

  test('mensagem inválida fecha com 4000 e versão antiga com 4001', async () => {
    const entrada = { tipo: 'entrar', versao: 2, apelido: 'x', aparelho: 'pc' };
    const invalidas = [
      'isto não é JSON',
      new Uint8Array([1, 2, 3]),
      JSON.stringify({ tipo: 'parar' }), // antes do `entrar`
      JSON.stringify({ ...entrada, apelido: ' \u200B ' }),
    ];
    for (const bruto of invalidas) {
      const cliente = await ligar(endereco);
      cliente.texto(bruto);
      expect(await cliente.fechamento).toBe(4000);
    }

    const antigo = await ligar(endereco);
    antigo.enviar({ ...entrada, versao: 0 });
    expect(await antigo.fechamento).toBe(4001);
  });

  test('quem manda mensagem inválida sai da sala na hora', async () => {
    const [kaio, nina] = await entrarVarios(2);
    kaio?.enviar({ tipo: 'transmitir', som: false });
    await nina?.visao((v) => v.transmissoes.length === 1);
    kaio?.enviar({ tipo: 'inventada' });
    expect(await kaio?.fechamento).toBe(4000);
    await nina?.visao((v) => v.transmissoes.length === 0);
  });

  test('a ligação de número 41 recebe 503', async () => {
    const abertas = await Promise.all(Array.from({ length: 40 }, () => ligar(endereco)));
    expect(await statusDaLigacao(endereco)).toBe(503);
    await abertas[0]?.fechar();
    await new Promise((pronto) => setTimeout(pronto, 300));
    expect(await statusDaLigacao(endereco)).toBe(101);
  });

  // Espera a sala tratar o que `quem` mandou e faz todos receberem algo depois disso: como cada ligação entrega
  // em ordem, um sinal que tivesse sido repassado chegaria antes do apelido novo.
  async function assentar(quem: Cliente, transmissor: Cliente, outros: Cliente[], apelido: string) {
    const desde = quem.mensagens.length;
    quem.enviar({ tipo: 'apelido', apelido: ' ' });
    await quem.ate((m) => m.tipo === 'recusa', desde);
    transmissor.enviar({ tipo: 'apelido', apelido });
    await Promise.all(outros.map((o) => o.visao((v) => v.transmissoes.some((x: any) => x.apelido === apelido))));
  }

  const sinais = (c: Cliente) => c.mensagens.filter((m) => m.tipo === 'sinal');
  const oferta = { descricao: { type: 'offer', sdp: 'v=0 oferta' } };
  const candidato = { candidato: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0 } };

  // Um transmissor (kaio), quem o assiste pela conexão c1 (nina) e quem está na sala sem assistir (leo).
  async function cena() {
    const [kaio, nina, leo] = (await entrarVarios(3)) as [Pessoa, Pessoa, Pessoa];
    kaio.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.transmissoes.length === 1);
    nina.enviar({ tipo: 'assistir', vendo: [{ id: kaio.id, conexao: 'c1' }] });
    await kaio.visao((v) => v.plateia.length === 1);
    return { kaio, nina, leo };
  }

  test('o sinal vai e volta entre quem assiste e quem transmite, com o `de` do servidor', async () => {
    const { kaio, nina, leo } = await cena();

    kaio.enviar({ tipo: 'sinal', para: nina.id, conexao: 'c1', dados: oferta, de: leo.id, extra: 1 });
    expect(await nina.ate((m) => m.tipo === 'sinal')).toEqual({ tipo: 'sinal', de: kaio.id, conexao: 'c1', dados: oferta });

    nina.enviar({ tipo: 'sinal', para: kaio.id, conexao: 'c1', dados: candidato, de: 'mentira' });
    expect(await kaio.ate((m) => m.tipo === 'sinal')).toEqual({
      tipo: 'sinal',
      de: nina.id,
      conexao: 'c1',
      dados: candidato,
    });
    expect(sinais(leo)).toEqual([]);
  });

  test('sinal de quem não tem esse par não chega', async () => {
    const { kaio, nina, leo } = await cena();
    const mandar = (de: Pessoa, para: string, conexao = 'c1') =>
      de.enviar({ tipo: 'sinal', para, conexao, dados: oferta });

    mandar(leo, kaio.id); // não assiste
    mandar(leo, nina.id); // espectador para espectador
    mandar(kaio, leo.id); // para quem não pediu
    mandar(nina, kaio.id, 'velha'); // conexão antiga
    mandar(kaio, nina.id, 'velha');
    mandar(kaio, kaio.id); // para si mesmo
    mandar(nina, 'ninguem');
    await assentar(leo, kaio, [nina, leo], 'um');
    await assentar(nina, kaio, [nina, leo], 'dois');
    await assentar(kaio, kaio, [nina, leo], 'tres');
    // Os dois ainda conversam: o que ficou para trás teria chegado antes.
    mandar(nina, kaio.id);
    await kaio.ate((m) => m.tipo === 'sinal');

    expect(sinais(kaio)).toHaveLength(1);
    expect(sinais(nina)).toEqual([]);
    expect(sinais(leo)).toEqual([]);
  });

  test('depois de parar de assistir ou de transmitir, o sinal não passa', async () => {
    const { kaio, nina } = await cena();

    nina.enviar({ tipo: 'assistir', vendo: [] });
    await kaio.visao((v) => v.plateia.length === 0);
    kaio.enviar({ tipo: 'sinal', para: nina.id, conexao: 'c1', dados: oferta });
    await assentar(kaio, kaio, [nina], 'um');

    nina.enviar({ tipo: 'assistir', vendo: [{ id: kaio.id, conexao: 'c2' }] });
    await kaio.visao((v) => v.plateia.length === 1);
    kaio.enviar({ tipo: 'parar' });
    await nina.visao((v) => v.transmissoes.length === 0);
    nina.enviar({ tipo: 'sinal', para: kaio.id, conexao: 'c2', dados: oferta });
    const desde = nina.mensagens.length;
    nina.enviar({ tipo: 'apelido', apelido: ' ' });
    await nina.ate((m) => m.tipo === 'recusa', desde);
    const antes = kaio.mensagens.length;
    kaio.enviar({ tipo: 'apelido', apelido: 'dois' });
    await kaio.ate((m) => m.visao?.voce.apelido === 'dois', antes);

    expect(sinais(kaio)).toEqual([]);
    expect(sinais(nina)).toEqual([]);
  });

  // A fila não recebe id, então ninguém de fora tem como endereçá-la; aqui é ela quem tenta falar.
  test('quem está na fila não troca sinais', async () => {
    const { kaio } = await cena();
    const resto = await entrarVarios(7);
    const espera = await entrar(endereco, 'espera');
    expect(espera.mensagens).toEqual([{ tipo: 'cheia', max: 10 }]);

    espera.enviar({ tipo: 'assistir', vendo: [{ id: kaio.id, conexao: 'c9' }] });
    espera.enviar({ tipo: 'sinal', para: kaio.id, conexao: 'c9', dados: oferta });
    await assentar(espera, kaio, resto, 'um');
    await assentar(kaio, kaio, resto, 'dois');

    expect(sinais(kaio)).toEqual([]);
    expect(espera.mensagens.filter((m) => m.tipo === 'sinal' || m.tipo === 'sala')).toEqual([]);
  });

  test('fechar o socket tira a transmissão dos outros em até 2 s', async () => {
    const { kaio, nina, leo } = await cena();
    leo.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.transmissoes.length === 2);

    const fechamento = kaio.fechar();
    for (const outro of [nina, leo]) {
      await outro.visao((v) => !v.transmissoes.some((x: any) => x.id === kaio.id), 2000);
    }
    expect(nomes((await nina.visao()).transmissoes)).toEqual(['p3']);
    expect(await fechamento).toBe(1000); // a sala responde ao fechamento: quem saiu não fica esperando
  });

  test('quem assiste e fecha sai da plateia', async () => {
    const { kaio, nina } = await cena();
    nina.fechar();
    await kaio.visao((v) => v.plateia.length === 0, 2000);
  });

  test('o 11º entra sozinho quando alguém sai', async () => {
    const [primeiro] = await entrarVarios(10);
    const espera = await entrar(endereco, 'espera');
    primeiro?.fechar();
    const visao = await espera.visao(() => true, 2000);
    expect(visao).toEqual({
      voce: { id: expect.any(String), apelido: 'espera', noAr: false },
      transmissoes: [],
      plateia: [],
    });
    espera.enviar({ tipo: 'transmitir', som: false });
    await espera.visao((v) => v.voce.noAr);
  });

  test('o sinal de vida `p` recebe `q`', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    kaio.texto('p');
    await kaio.ate((m) => m.tipo === 'q');
  });

  test('nomes chegam na ordem certa aos outros transmissores', async () => {
    const [kaio, nina, leo] = await entrarVarios(3);
    kaio?.enviar({ tipo: 'transmitir', som: false });
    await leo?.visao((v) => v.transmissoes.length === 1);
    nina?.enviar({ tipo: 'transmitir', som: false });
    expect(nomes((await leo?.visao((v) => v.transmissoes.length === 2))?.transmissoes)).toEqual(['p1', 'p2']);
  });
});

// ÁREA CRÍTICA: quem volta como quem.
describe('quem cai volta como a mesma pessoa', () => {
  beforeAll(() => levantar('volta'));
  afterAll(parar);

  const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));
  const chaves = (c: Cliente) => c.mensagens.filter((m) => m.tipo === 'chave');

  async function comChave(apelido: string) {
    const pessoa = await entrar(endereco, apelido);
    return Object.assign(pessoa, { chave: await chaveDe(pessoa) });
  }
  const voltar = (de: { id: string; chave: string }, apelido: string) =>
    entrar(endereco, apelido, 'pc', { id: de.id, chave: de.chave });

  // Kaio no ar, Nina assistindo pela conexão c1, e Kaio também assistindo Nina.
  async function cena() {
    const kaio = await comChave('Kaio');
    const nina = await comChave('Nina');
    kaio.enviar({ tipo: 'transmitir', som: false });
    nina.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.voce.noAr && v.transmissoes.length === 1);
    nina.enviar({ tipo: 'assistir', vendo: [{ id: kaio.id, conexao: 'c1' }] });
    kaio.enviar({ tipo: 'assistir', vendo: [{ id: nina.id, conexao: 'c2' }] });
    await kaio.visao((v) => v.plateia.length === 1);
    await nina.visao((v) => v.plateia.length === 1);
    return { kaio, nina };
  }

  test('a chave vai uma vez, só para a própria pessoa', async () => {
    const { kaio, nina } = await cena();
    for (const [dono, outro] of [[kaio, nina], [nina, kaio]] as const) {
      expect(chaves(dono)).toEqual([{ tipo: 'chave', chave: expect.stringMatching(/^[0-9a-f-]{36}$/) }]);
      expect(JSON.stringify(outro.mensagens)).not.toContain(dono.chave);
      expect(JSON.stringify(dono.mensagens.filter((m) => m.tipo !== 'chave'))).not.toContain(dono.chave);
    }
    expect(kaio.chave).not.toBe(nina.chave);
  });

  test('ainda na sala: mesmo id e mesmo lugar, o socket velho fecha com 4002 e ninguém pisca', async () => {
    const { kaio, nina } = await cena();
    const desde = (await nina.visao()).transmissoes[0].desde;
    const antes = nina.mensagens.length;

    const volta = await voltar(kaio, 'Kaio');
    expect(volta.id).toBe(kaio.id);
    expect(await kaio.fechamento).toBe(4002);
    const retrato = await volta.visao();
    expect(retrato.voce).toEqual({ id: kaio.id, apelido: 'Kaio', noAr: true });
    expect(retrato.plateia).toEqual([{ id: nina.id, apelido: 'Nina', conexao: 'c1' }]);
    expect((await nina.visao()).plateia).toEqual([{ id: kaio.id, apelido: 'Kaio', conexao: 'c2' }]);
    expect(chaves(volta)).toEqual([]);

    // O sinal segue para a ligação nova.
    nina.enviar({ tipo: 'sinal', para: kaio.id, conexao: 'c1', dados: { candidato: { candidate: 'x' } } });
    await volta.ate((m) => m.tipo === 'sinal');
    // Quem assiste não viu a transmissão sair nem voltar.
    await pausa(300);
    const depois = nina.mensagens.slice(antes).filter((m) => m.tipo === 'sala');
    for (const m of depois) expect(m.visao.transmissoes).toMatchObject([{ id: kaio.id, desde }]);
  });

  test('o apelido novo vale na volta', async () => {
    const { kaio, nina } = await cena();
    const volta = await voltar(kaio, 'Kaká');
    expect(volta.id).toBe(kaio.id);
    await nina.visao((v) => v.transmissoes[0]?.apelido === 'Kaká');
  });

  test('o que o socket velho ainda manda, e o fechamento dele, não derrubam o novo', async () => {
    const nina = await comChave('Nina');
    const velho = await ligarCru(endereco);
    velho.mandar({ tipo: 'entrar', versao: 2, apelido: 'Kaio', aparelho: 'pc' });
    await velho.ate('"chave":"');
    velho.mandar({ tipo: 'transmitir', som: false });
    const [transmissao] = (await nina.visao((v) => v.transmissoes.length === 1)).transmissoes;
    const id: string = transmissao.id;
    const chave = velho.chave();

    const volta = await voltar({ id, chave }, 'Kaio');
    expect(volta.id).toBe(id);
    await velho.ate('\x88\x02\x0f\xa2'); // fechado pela sala com 4002
    const antes = nina.mensagens.length;
    velho.mandar({ tipo: 'parar' });
    velho.mandar({ tipo: 'apelido', apelido: 'intruso' });
    velho.mandar({ tipo: 'inventada' });
    velho.fechar();
    await pausa(500);
    velho.soltar();
    await pausa(300);
    expect(nina.mensagens.slice(antes)).toEqual([]);
    volta.enviar({ tipo: 'apelido', apelido: 'Kaio 2' });
    await nina.visao((v) => v.transmissoes[0]?.id === id && v.transmissoes[0]?.apelido === 'Kaio 2');
  });

  test('depois de sair, volta com o mesmo id e fora do ar', async () => {
    const { kaio, nina } = await cena();
    await kaio.fechar();
    await nina.visao((v) => v.transmissoes.length === 0);
    const volta = await voltar(kaio, 'Kaio');
    expect(volta.id).toBe(kaio.id);
    expect((await volta.visao()).voce.noAr).toBe(false);
    volta.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.transmissoes[0]?.id === kaio.id);
  });

  test('volta duas vezes, e a cada vez só a ligação mais nova vale', async () => {
    const { kaio, nina } = await cena();
    const primeira = await voltar(kaio, 'Kaio');
    const segunda = await voltar(kaio, 'Kaio');
    expect([primeira.id, segunda.id]).toEqual([kaio.id, kaio.id]);
    expect(await primeira.fechamento).toBe(4002);
    await segunda.fechar();
    await nina.visao((v) => v.transmissoes.length === 0);
    const terceira = await voltar(kaio, 'Kaio');
    expect(terceira.id).toBe(kaio.id);
  });

  test.each([
    ['chave errada', (kaio: { id: string }) => ({ id: kaio.id, chave: crypto.randomUUID() })],
    ['o id de outro com a minha chave', (_: unknown, nina: { id: string }, minha: string) => ({ id: nina.id, chave: minha })],
    ['id que nunca existiu', (_: unknown, __: unknown, minha: string) => ({ id: crypto.randomUUID(), chave: minha })],
  ])('%s: entra como pessoa nova e não mexe em ninguém', async (_, montar) => {
    const { kaio, nina } = await cena();
    const leo = await comChave('Léo');
    const volta = montar(kaio, nina, leo.chave);
    const novo = await entrar(endereco, 'intruso', 'pc', volta);
    expect(novo.id).not.toBe(kaio.id);
    expect(novo.id).not.toBe(nina.id);
    expect((await novo.visao()).voce.noAr).toBe(false);
    expect(await chaveDe(novo)).not.toBe(volta.chave);
    expect(chaves(novo)).toHaveLength(1);
    // As duas pessoas de antes seguem ligadas e no ar.
    kaio.enviar({ tipo: 'apelido', apelido: 'Kaio 2' });
    await nina.visao((v) => v.transmissoes.some((t: any) => t.id === kaio.id && t.apelido === 'Kaio 2'));
    expect((await kaio.visao()).transmissoes.map((t: any) => t.id)).toEqual([nina.id]);
  });

  test('quem já entrou não troca de identidade, nem com a chave certa de outro', async () => {
    const { kaio, nina } = await cena();
    const leo = await comChave('Léo');
    leo.enviar({ tipo: 'entrar', versao: 2, apelido: 'Léo', aparelho: 'pc', volta: { id: kaio.id, chave: kaio.chave } });
    leo.enviar({ tipo: 'apelido', apelido: 'Leozinho' });
    await leo.visao((v) => v.voce.apelido === 'Leozinho');
    expect((await leo.visao()).voce.id).toBe(leo.id);
    kaio.enviar({ tipo: 'apelido', apelido: 'Kaio 2' });
    await nina.visao((v) => v.transmissoes[0]?.apelido === 'Kaio 2');
  });

  test('volta mal formada fecha com 4000', async () => {
    const cliente = await ligar(endereco);
    cliente.enviar({ tipo: 'entrar', versao: 2, apelido: 'x', aparelho: 'pc', volta: { id: 'a' } });
    expect(await cliente.fechamento).toBe(4000);
  });

  test('com a sala cheia, quem volta vai para a fila e entra depois com o mesmo id', async () => {
    const kaio = await comChave('Kaio');
    const outros = await entrarVarios(9);
    await kaio.fechar();
    await pausa(300);
    const decimo = await entrar(endereco, 'décimo');
    expect(decimo.mensagens[0]?.tipo).toBe('sala');

    const volta = await voltar(kaio, 'Kaio');
    expect(volta.mensagens).toEqual([{ tipo: 'cheia', max: 10 }]);
    // Da fila, cai e volta: continua na fila, com o mesmo lugar.
    const outraVez = await voltar(kaio, 'Kaio');
    expect(outraVez.mensagens).toEqual([{ tipo: 'cheia', max: 10 }]);
    expect(await volta.fechamento).toBe(4002);

    outros[0]?.fechar();
    expect((await outraVez.visao()).voce.id).toBe(kaio.id);
  });

  test('quem só esteve na fila não recebe chave, e volta no fim dela como pessoa nova', async () => {
    await entrarVarios(10);
    const espera = await entrar(endereco, 'espera');
    await pausa(300);
    expect(espera.mensagens).toEqual([{ tipo: 'cheia', max: 10 }]);
  });
});

describe('com os tempos curtos: 3 s sem sinal, 1 s sem entrar', () => {
  beforeAll(() => levantar('curto', { SEM_SINAL_S: 3, SEM_ENTRAR_S: 1, VOLTA_S: 2 }));
  afterAll(parar);

  const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));

  test('quem para de mandar `p` cai com 4002, e quem continua fica', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    const pararKaio = kaio.pingar();
    const nina = await entrar(endereco, 'Nina');
    nina.pingar();
    kaio.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.transmissoes.length === 1);

    // Enquanto manda `p`, fica além do prazo contado da entrada.
    await pausa(4500);
    expect((await nina.visao()).transmissoes).toHaveLength(1);

    const parou = Date.now();
    pararKaio();
    await nina.visao((v) => v.transmissoes.length === 0, 8000);
    expect(Date.now() - parou).toBeGreaterThan(2000);
    expect(await kaio.fechamento).toBe(4002);

    nina.enviar({ tipo: 'transmitir', som: false });
    await nina.visao((v) => v.voce.noAr);
  });

  test('ligação que não manda `entrar` cai, mesmo mandando `p`', async () => {
    const parada = await ligar(endereco);
    parada.pingar(200);
    const aberta = Date.now();
    expect(await parada.fechamento).toBe(4002);
    expect(Date.now() - aberta).toBeLessThan(3000);
  });

  test('passado o prazo, a chave não vale mais; dentro dele, vale', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    const chave = await chaveDe(kaio);
    await kaio.fechar();
    const cedo = await entrar(endereco, 'Kaio', 'pc', { id: kaio.id, chave });
    expect(cedo.id).toBe(kaio.id);
    await cedo.fechar();
    await pausa(2500);
    const tarde = await entrar(endereco, 'Kaio', 'pc', { id: kaio.id, chave });
    expect(tarde.id).not.toBe(kaio.id);
  });

  test('quem a sala derrubou por falta de sinal também volta com o mesmo id', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    const chave = await chaveDe(kaio);
    expect(await kaio.fechamento).toBe(4002);
    const volta = await entrar(endereco, 'Kaio', 'pc', { id: kaio.id, chave });
    expect(volta.id).toBe(kaio.id);
  });

  // O lugar é antigo, a ligação é nova: o prazo do sinal conta a partir dela.
  test('quem volta antes do primeiro `p` não cai por causa da hora em que entrou', async () => {
    const kaio = await entrar(endereco, 'Kaio');
    const chave = await chaveDe(kaio);
    const calar = kaio.pingar();
    await pausa(3500);
    const volta = await entrar(endereco, 'Kaio', 'pc', { id: kaio.id, chave });
    calar();
    expect(volta.id).toBe(kaio.id);
    await pausa(1800);
    volta.enviar({ tipo: 'transmitir', som: false });
    await volta.visao((v) => v.voce.noAr);
  });

  test('a sala volta a vigiar depois de ficar vazia', async () => {
    await pausa(1500);
    const muda = await entrar(endereco, 'muda');
    expect(await muda.fechamento).toBe(4002);
  });
});
