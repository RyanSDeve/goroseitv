// A fase 1 por inteiro, num Chrome de verdade contra o servidor local (build demo, sem internet).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FrameLocator } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { fecharAbas, fecharChrome, jogoDaCor, novaAba } from './navegador';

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
