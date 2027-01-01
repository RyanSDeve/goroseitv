import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';

// Porta, banco e registro só desta prova, para não se misturar com o `npm run dev`.
const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-prova-'));
let servidor: { pasta: string; porta: number; estado: string; registro: string };
let endereco: string;

beforeAll(async () => {
  servidor = {
    pasta: 'dist/site',
    porta: await portaLivre(),
    estado: join(temporaria, 'estado'),
    registro: join(temporaria, 'registro'),
  };
  endereco = await subir(servidor);
});

afterAll(async () => {
  await parar();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const saude = async () => (await fetch(`${endereco}/api/saude`)).json();

// Pede o WebSocket por HTTP puro, para escolher o Origin e ler o status da recusa.
function abrir(origem?: string): Promise<number | undefined> {
  return new Promise((pronto, falhou) => {
    const pedido = request(`${endereco}/api/ws`, {
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
        ...(origem ? { Origin: origem } : {}),
      },
    });
    pedido.on('response', (resposta) => {
      resposta.resume();
      pronto(resposta.statusCode);
    });
    pedido.on('upgrade', (resposta, ligacao) => {
      ligacao.destroy();
      pronto(resposta.statusCode);
    });
    pedido.on('error', falhou);
    pedido.end();
  });
}

test('a página responde 200 pelo Pages e lê o banco', async () => {
  const pagina = await fetch(endereco);
  expect(pagina.status).toBe(200);
  expect(await pagina.text()).toContain('abre.js');
  expect(await saude()).toEqual({ ok: true, versao: expect.any(String), esquema: 1, aberturas: 0 });
});

test('duas aberturas somam 2', async () => {
  expect(await abrir(endereco)).toBe(101);
  expect(await abrir(endereco)).toBe(101);
  expect((await saude()).aberturas).toBe(2);
});

test('origem diferente ou ausente recebe 403 e não conta', async () => {
  expect(await abrir('http://outro.exemplo')).toBe(403);
  expect(await abrir()).toBe(403);
  expect((await saude()).aberturas).toBe(2);
});

test('sem Upgrade é 426 e o resto de /api é 404', async () => {
  expect((await fetch(`${endereco}/api/ws`)).status).toBe(426);
  expect((await fetch(`${endereco}/api/outra`)).status).toBe(404);
  expect((await fetch(`${endereco}/api/saude`, { method: 'POST' })).status).toBe(404);
});

test('depois de derrubar e subir com o mesmo estado, o número continua', async () => {
  await parar();
  await expect(fetch(`${endereco}/api/saude`)).rejects.toThrow();
  endereco = await subir(servidor);
  expect((await saude()).aberturas).toBe(2);
});
