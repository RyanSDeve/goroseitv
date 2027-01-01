// Cair e voltar sozinho: dois vídeos lado a lado, e a rede de um deles some por um tempo. Nada é clicado.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { argumentos, fecharChrome, jogoDaCor, novaAba, PC } from './navegador';
import { criarRede, fecharRedes, type Rede } from './rede';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-volta-'));
const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));
const PRAZO_MS = 15_000;

interface Pessoa {
  page: Page;
  rede: Rede;
  erros: string[];
}
let kaio: Pessoa;
let nina: Pessoa;
let leo: Pessoa;
let porta: number;

async function chegar(caminho: string): Promise<Pessoa> {
  const rede = await criarRede(porta);
  const { page, erros } = await novaAba(PC);
  await rede.vestir(page);
  await page.goto(`${rede.endereco}/${caminho}`);
  return { page, rede, erros };
}

const chamar = (p: Pessoa, nome: 'transmitir' | 'parar') =>
  p.page.evaluate((n) => (window as never as { __prova: Record<string, () => unknown> }).__prova[n as string]?.(), nome);

async function transmissor(apelido: string, jogo: Jogo): Promise<Pessoa> {
  const pessoa = await chegar(`?apoio=${apelido}&falso=${jogo}`);
  await pessoa.page.waitForFunction(() => '__prova' in window);
  await pessoa.page.waitForTimeout(1000);
  await chamar(pessoa, 'transmitir');
  return pessoa;
}

// De cada vídeo na tela de quem assiste: o jogo que a imagem mostra e quantos quadros já passaram.
const olhar = (p: Pessoa) =>
  p.page.locator('.palco video').evaluateAll((videos) =>
    (videos as HTMLVideoElement[]).map((video) => {
      const tela = document.createElement('canvas');
      tela.width = video.videoWidth || 1;
      tela.height = video.videoHeight || 1;
      const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
      pincel.drawImage(video, 0, 0);
      const ponto = pincel.getImageData(Math.floor(tela.width * 0.8), Math.floor(tela.height * 0.06), 1, 1);
      return { cor: [...ponto.data].slice(0, 3), quadros: video.getVideoPlaybackQuality().totalVideoFrames };
    }),
  );
const jogos = async (p: Pessoa) => (await olhar(p)).map((v) => jogoDaCor(v.cor));

// Os jogos cujos vídeos estão andando agora, na ordem em que estão na tela.
async function andando(p: Pessoa): Promise<string[]> {
  const antes = await olhar(p);
  await pausa(500);
  const depois = await olhar(p);
  return depois.flatMap((v, i) => (v.quadros > (antes[i]?.quadros ?? Number.MAX_SAFE_INTEGER) ? [jogoDaCor(v.cor)] : []));
}

// A partir daqui a rede já voltou: os dois lado a lado, andando, dentro do prazo.
async function voltaOsDois(rotulo: string): Promise<void> {
  const inicio = Date.now();
  await expect.poll(() => andando(leo), { timeout: PRAZO_MS, interval: 200 }).toEqual(['moba', 'tiro']);
  expect(await leo.page.locator('.palco.n2').count()).toBe(1);
  console.log(`${rotulo}: imagem dos dois de volta em ${Date.now() - inicio} ms`);
}

// O que o navegador faz quando o Wi-Fi volta.
const avisarInternet = (p: Pessoa) => p.page.evaluate(() => window.dispatchEvent(new Event('online')));

beforeAll(async () => {
  argumentos.push('--disable-features=WebRtcHideLocalIpsWithMdns');
  porta = await portaLivre();
  await subir({ pasta: 'dist/demo', porta, estado: join(temporaria, 'estado'), registro: join(temporaria, 'registro') });
  kaio = await transmissor('Kaio', 'moba');
  nina = await transmissor('Nina', 'tiro');
  leo = await chegar('');
  await leo.page.getByLabel('Seu apelido').fill('Leo');
  await leo.page.getByLabel('Seu apelido').press('Enter');
  await leo.page.getByRole('button', { name: 'Ver Nina junto' }).click();
}, 90_000);

afterAll(async () => {
  await fecharChrome();
  await fecharRedes();
  await parar();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

describe('cair e voltar', () => {
  test('começa com os dois lado a lado', async () => {
    await expect.poll(() => andando(leo), { timeout: 30_000 }).toEqual(['moba', 'tiro']);
  });

  test('10 s sem rede para quem assiste', async () => {
    leo.rede.cortar();
    await pausa(10_000);
    expect(await andando(leo)).toEqual([]);
    expect(await jogos(leo)).toEqual(['moba', 'tiro']); // o último quadro fica
    leo.rede.religar();
    await avisarInternet(leo);
    await voltaOsDois('espectador, 10 s');
  });

  test('10 s sem rede para quem transmite', async () => {
    kaio.rede.cortar();
    await pausa(10_000);
    expect(await andando(leo)).toEqual(['tiro']);
    expect(await jogos(leo)).toEqual(['moba', 'tiro']);
    kaio.rede.religar();
    await avisarInternet(kaio);
    await voltaOsDois('transmissor, 10 s');
  });

  // Sem o aviso `online`: a própria ligação percebe o silêncio e vai tentando.
  test('60 s sem rede para quem transmite, já fora da sala', { timeout: 120_000 }, async () => {
    kaio.rede.cortar();
    await pausa(60_000);
    expect(await jogos(leo)).toEqual(['tiro']);
    kaio.rede.religar();
    await voltaOsDois('transmissor, 60 s');
  });

  test('parar durante a queda tira do ar quando volta', async () => {
    kaio.rede.cortar();
    await pausa(3000);
    await chamar(kaio, 'parar');
    await pausa(1000);
    expect(await jogos(leo)).toEqual(['moba', 'tiro']);
    kaio.rede.religar();
    await avisarInternet(kaio);
    await expect.poll(() => jogos(leo), { timeout: PRAZO_MS }).toEqual(['tiro']);
    await expect.poll(() => andando(leo), { timeout: PRAZO_MS }).toEqual(['tiro']);
    for (const pessoa of [kaio, nina, leo]) {
      // O que falha enquanto a rede está fora é esperado; erro da página, não.
      expect(pessoa.erros.filter((e) => !/WebSocket|ERR_/.test(e))).toEqual([]);
    }
  });
});
