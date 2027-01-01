import { existsSync, mkdtempSync, rmSync } from 'node:fs';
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
  const html = await pagina.text();
  expect(html).toContain('id="palco"');
  expect(html).toMatch(/<script type="module"[^>]* src="\/assets\//);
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

test('o Pages guarda o estado na pasta dele, longe do banco da sala', () => {
  expect(existsSync(join(servidor.estado, 'pages'))).toBe(true);
});

// Os dois processos na mesma pasta brigavam pelo mesmo banco (SQLITE_BUSY) e a subida falhava às vezes.
test('10 subidas seguidas com o mesmo estado', { timeout: 300_000 }, async () => {
  for (let vez = 1; vez <= 10; vez++) {
    await parar();
    endereco = await subir(servidor);
    expect((await saude()).aberturas, `subida ${vez}`).toBe(2);
  }
});

test('a página sai com os cabeçalhos de proteção e não pede nada de fora', async () => {
  const { headers } = await fetch(endereco);
  expect(headers.get('content-security-policy')).toBe(
    "default-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  );
  expect(headers.get('referrer-policy')).toBe('no-referrer');
  expect(headers.get('x-content-type-options')).toBe('nosniff');
  expect(await (await fetch(endereco)).text()).not.toMatch(/https?:\/\//);
});
