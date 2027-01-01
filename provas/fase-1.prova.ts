// A fase 1 por inteiro, num Chrome de verdade contra o servidor local (build demo, sem internet).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type FrameLocator, type Page } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { type Aba, comTelaDeMentira, fecharAbas, fecharChrome, jogoDaCor, novaAba, PC, telaDeMentira } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-fase1-'));
let endereco: string;

beforeAll(async () => {
  endereco = await subir({
    pasta: 'dist/demo',
    porta: await portaLivre(),
    estado: join(temporaria, 'estado'),
    registro: join(temporaria, 'registro'),
  });
});

afterEach(fecharAbas);

afterAll(async () => {
  await fecharChrome();
  await parar();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// A cor do meio da faixa de cima de um <video>.
const cor = (el: Element) => {
  const video = el as HTMLVideoElement;
  const tela = document.createElement('canvas');
  tela.width = video.videoWidth || 1;
  tela.height = video.videoHeight || 1;
  const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
  pincel.drawImage(video, 0, 0);
  return [...pincel.getImageData(Math.floor(tela.width * 0.8), Math.floor(tela.height * 0.06), 1, 1).data].slice(0, 3);
};
const jogos = async (em: FrameLocator) =>
  Promise.all((await em.locator('.palco video').all()).map(async (v) => jogoDaCor(await v.evaluate(cor))));
const naTela = (em: FrameLocator, ...esperados: Jogo[]) =>
  expect.poll(() => jogos(em), { timeout: 20_000 }).toEqual(esperados);

describe('a página dos quatro (npm run demo)', () => {
  test('quatro pessoas de verdade; transmitir, esconder, fechar a aba e reabrir', async () => {
    const { page, erros } = await novaAba({ width: 1920, height: 1080 });
    await page.goto(`${endereco}/quatro.html`);
    const quadro = (nome: string) => page.frameLocator(`iframe[title="${nome}"]`);
    const apertar = (nome: string, rotulo: string) =>
      page.locator(`section[data-pessoa="${nome}"]`).getByRole('button', { name: rotulo, exact: true }).click();
    const no = (nome: string, rotulo: string) => quadro(nome).getByRole('button', { name: rotulo, exact: true });

    // Cada quadro é uma pessoa, e um não troca o apelido do outro: nada é guardado.
    for (const nome of ['Kaio', 'Nina', 'Leo', 'Bia']) {
      await expect.poll(() => quadro(nome).locator('.eu').textContent(), { timeout: 20_000 }).toContain(nome);
    }
    expect(await page.evaluate(() => localStorage.getItem('goroseitv.apelido'))).toBeNull();

    await no('Kaio', 'Transmitir').click();
    await no('Kaio', 'Escolher janela').click();
    await naTela(quadro('Leo'), 'moba'); // a fonte falsa do quadro, não a tela do PC
    await no('Nina', 'Transmitir').click();
    await expect.poll(() => no('Kaio', '3 assistindo').count(), { timeout: 20_000 }).toBe(1);

    await apertar('Leo', 'Esconder');
    await expect.poll(() => quadro('Leo').locator('.palco video').count(), { timeout: 10_000 }).toBe(0);
    await expect.poll(() => no('Kaio', '2 assistindo').count()).toBe(1);
    await apertar('Leo', 'Mostrar');
    await naTela(quadro('Leo'), 'moba');

    await apertar('Kaio', 'Fechar a aba');
    await naTela(quadro('Leo'), 'tiro');
    await apertar('Kaio', 'Reabrir');
    await expect.poll(() => quadro('Kaio').locator('.eu').textContent(), { timeout: 20_000 }).toContain('Kaio');
    expect(erros).toEqual([]);
  });
});

// Os prints que ficam no repositório, só com nomes e jogos inventados. Só grava o que falta, para
// rodar a prova de novo não mudar o repositório; para refazer, apague a pasta.
const PRINTS = 'docs/provas/fase-1';
async function registrar(page: Page, nome: string): Promise<void> {
  const path = `${PRINTS}/${nome}.png`;
  if (existsSync(path)) return;
  mkdirSync(PRINTS, { recursive: true });
  await page.screenshot({ path, animations: 'disabled' });
}

const botao = (page: Page, nome: string) => page.getByRole('button', { name: nome, exact: true });

// Como qualquer pessoa: abre o endereço, digita o apelido e entra.
async function entrar(page: Page, apelido: string): Promise<void> {
  await page.goto(`${endereco}/`);
  await page.getByLabel('Seu apelido').fill(apelido);
  await page.getByLabel('Seu apelido').press('Enter');
  await expect.poll(() => page.locator('.eu').textContent(), { timeout: 15_000 }).toContain(apelido);
}

async function transmitir(page: Page): Promise<void> {
  await botao(page, 'Transmitir').click();
  // O aviso de antes só aparece na primeira vez neste navegador.
  await botao(page, 'Escolher janela').click();
  await expect.poll(() => botao(page, 'Parar').count()).toBe(1);
}

const videos = (page: Page) =>
  page.locator('.palco video').evaluateAll((todos) =>
    (todos as HTMLVideoElement[]).map((v) => {
      const { x, y, width, height } = v.getBoundingClientRect();
      return { x, y, width, height, quadros: v.getVideoPlaybackQuality().totalVideoFrames };
    }),
  );
const coresDe = async (page: Page) =>
  Promise.all((await page.locator('.palco video').all()).map(async (v) => jogoDaCor(await v.evaluate(cor))));

// Os vídeos pedidos, cada um com a sua cor, e todos recebendo quadros.
async function conferirVideos(page: Page, ...esperados: Jogo[]): Promise<void> {
  await expect.poll(() => coresDe(page), { timeout: 20_000 }).toEqual(esperados);
  const antes = await videos(page);
  await new Promise((pronto) => setTimeout(pronto, 1000));
  const depois = await videos(page);
  for (const [i, video] of antes.entries()) {
    expect((depois[i]?.quadros ?? 0) - video.quadros, `quadros de ${esperados[i]} em 1 s`).toBeGreaterThan(5);
  }
}

// Kaio e Nina no ar; Leo e Bia veem os dois lado a lado.
async function duasNoAr(kaio: Page): Promise<{ nina: Aba; leo: Aba; bia: Aba }> {
  await entrar(kaio, 'Kaio');
  await transmitir(kaio);
  const nina = await comTelaDeMentira('tiro');
  await entrar(nina.page, 'Nina');
  await transmitir(nina.page);
  const leo = await novaAba();
  const bia = await novaAba();
  for (const [aba, nome] of [
    [leo, 'Leo'],
    [bia, 'Bia'],
  ] as const) {
    await entrar(aba.page, nome);
    await conferirVideos(aba.page, 'moba');
    await aba.page.mouse.move(600, 300); // parados, os controles somem
    await botao(aba.page, 'Ver Nina junto').click();
    await conferirVideos(aba.page, 'moba', 'tiro');
  }
  return { nina, leo, bia };
}

// Espera Kaio sumir da tela dos outros três e devolve quanto demorou.
async function sumir(outros: Aba[], prazo: number): Promise<number> {
  const inicio = Date.now();
  await expect
    .poll(
      () => Promise.all(outros.map((a) => a.page.evaluate(() => document.body.innerHTML.includes('Kaio')))),
      { timeout: prazo, interval: 50 },
    )
    .toEqual(outros.map(() => false));
  return Date.now() - inicio;
}

describe('os critérios da fase 1', () => {
  test('4 pessoas entram pelo mesmo endereço, só com apelido', async () => {
    const abas: Aba[] = [];
    for (const nome of ['Kaio', 'Nina', 'Leo', 'Bia']) {
      const aba = await novaAba(); // um contexto novo: nada em comum com os outros
      abas.push(aba);
      await aba.page.goto(`${endereco}/`);
      await aba.page.getByLabel('Seu apelido').waitFor();
      // Um campo só: nem senha, nem conta, nem código.
      expect(await aba.page.locator('input').count()).toBe(1);
      expect(await aba.page.locator('input[type=password]').count()).toBe(0);
      if (nome === 'Kaio') await registrar(aba.page, '1-entrada');
      await entrar(aba.page, nome);
      expect(aba.page.url()).toBe(`${endereco}/`);
      await expect.poll(() => aba.page.getByRole('heading', { name: 'Ninguém no ar' }).isVisible()).toBe(true);
      const entrou = aba.enviadas.map(String).find((m) => m.includes('"entrar"')) ?? '{}';
      expect(Object.keys(JSON.parse(entrou)).sort()).toEqual(['aparelho', 'apelido', 'tipo', 'versao']);
    }
    for (const [i, aba] of abas.entries()) {
      // Os quatro continuam na sala ao mesmo tempo.
      expect(aba.recebidas.some((m) => m.includes('"cheia"'))).toBe(false);
      await registrar(aba.page, `1-sala-${i + 1}`);
      expect(aba.erros).toEqual([]);
    }
  });

  test('duas transmissões ao mesmo tempo, vistas lado a lado', async () => {
    const kaio = await comTelaDeMentira('moba');
    const { nina, leo, bia } = await duasNoAr(kaio.page);
    for (const { page } of [leo, bia]) {
      const [a, b] = await videos(page);
      expect(a && b && a.x + a.width <= b.x).toBe(true);
      expect(a?.height).toBeGreaterThan(60);
      expect(a?.height).toBe(b?.height);
      expect(b && b.x + b.width <= PC.width).toBe(true);
    }
    await leo.page.mouse.move(610, 310);
    await registrar(leo.page, '2-lado-a-lado');
    for (const aba of [kaio, nina, leo, bia]) expect(aba.erros).toEqual([]);
  });

  // Quem sobra vê o outro vídeo continuar.
  async function conferirSobra(nina: Aba, leo: Aba, bia: Aba, print: string) {
    for (const { page } of [leo, bia]) await conferirVideos(page, 'tiro');
    await leo.page.mouse.move(620, 320);
    await registrar(leo.page, print);
    for (const aba of [nina, leo, bia]) expect(aba.erros).toEqual([]);
  }

  test('fechar a aba tira a transmissão da sala em até 2 s', async () => {
    const kaio = await comTelaDeMentira('moba');
    const { nina, leo, bia } = await duasNoAr(kaio.page);
    await kaio.page.close();
    const ms = await sumir([nina, leo, bia], 2000);
    console.log(`aba fechada: sumiu dos outros três em ${ms} ms`);
    await conferirSobra(nina, leo, bia, '3-aba-fechada');
  });

  test('matar o processo do Chrome tira a transmissão em até 60 s', async () => {
    const servidor = await chromium.launchServer({ channel: 'chrome', headless: true });
    try {
      const separado = await chromium.connect(servidor.wsEndpoint());
      const kaio = await (await separado.newContext({ viewport: PC })).newPage();
      await telaDeMentira(kaio, 'moba');
      const { nina, leo, bia } = await duasNoAr(kaio);
      // A árvore inteira, e só a deste Chrome.
      const pid = servidor.process().pid as number;
      if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' });
      else servidor.process().kill('SIGKILL');
      const ms = await sumir([nina, leo, bia], 60_000);
      console.log(`Chrome morto: sumiu dos outros três em ${ms} ms`);
      await conferirSobra(nina, leo, bia, '4-chrome-morto');
    } finally {
      await servidor.kill();
    }
  }, 150_000);
});
