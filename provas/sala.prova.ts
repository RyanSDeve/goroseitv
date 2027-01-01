import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { type Cliente, entrar, fecharTodos, ligar, statusDaLigacao } from './cliente';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-sala-'));
let endereco: string;

async function levantar(nome: string) {
  endereco = await subir({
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

async function entrarVarios(quantos: number): Promise<(Cliente & { id: string })[]> {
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
    expect(vista.transmissoes).toEqual([{ id: kaio.id, apelido: 'Kaio', desde: expect.any(Number), som: false }]);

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

    for (const espectador of [nina, leo]) {
      for (const m of espectador?.mensagens ?? []) expect(m.visao.plateia).toEqual([]);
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
    sobra.enviar({ tipo: 'entrar', versao: 1, apelido: 'p21', aparelho: 'pc' });
    expect(await sobra.fechamento).toBe(4009);
  });

  test('mensagem inválida fecha com 4000 e versão antiga com 4001', async () => {
    const entrada = { tipo: 'entrar', versao: 1, apelido: 'x', aparelho: 'pc' };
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

  test('nomes chegam na ordem certa aos outros transmissores', async () => {
    const [kaio, nina, leo] = await entrarVarios(3);
    kaio?.enviar({ tipo: 'transmitir', som: false });
    await leo?.visao((v) => v.transmissoes.length === 1);
    nina?.enviar({ tipo: 'transmitir', som: false });
    expect(nomes((await leo?.visao((v) => v.transmissoes.length === 2))?.transmissoes)).toEqual(['p1', 'p2']);
  });
});
