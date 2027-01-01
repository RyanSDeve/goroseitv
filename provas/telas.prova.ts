// As telas da sala, num Chrome de verdade contra o servidor local (build demo, sem internet).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { type Aba, fecharAbas, fecharChrome, conferirCena, jogoDaCor, novaAba } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-telas-'));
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

// Quem transmite com a página de apoio e a fonte falsa, sem passar pelas telas.
async function transmissor(nome: string, jogo: Jogo): Promise<Aba> {
  const aba = await novaAba();
  await aba.page.goto(`${endereco}/?apoio=${nome}&falso=${jogo}`);
  await aba.page.waitForFunction(() => '__prova' in window);
  await expect
    .poll(() => aba.recebidas.some((m) => m.startsWith('{"tipo":"sala"')), { timeout: 15_000 })
    .toBe(true);
  await aba.page.evaluate(() => (window as never as { __prova: { transmitir(): Promise<boolean> } }).__prova.transmitir());
  await expect.poll(() => aba.recebidas.at(-1)).toContain('"noAr":true');
  return aba;
}

// Uma pessoa no site, como qualquer outra: abre, digita o apelido e entra.
async function pessoa(apelido: string, aba?: Aba): Promise<Aba> {
  const nova = aba ?? (await novaAba());
  await nova.page.goto(`${endereco}/`);
  await nova.page.getByLabel('Seu apelido').fill(apelido);
  await nova.page.getByLabel('Seu apelido').press('Enter');
  return nova;
}

const botao = (aba: Aba, nome: string) => aba.page.getByRole('button', { name: nome, exact: true });
const videos = (aba: Aba) => aba.page.locator('.palco video');
const titulos = (aba: Aba) => aba.page.locator('h2.nome, figcaption .nome').allTextContents();

// A cor do meio da faixa de cima de uma imagem (<video> ou <canvas>).
const cor = (el: Element) => {
  const imagem = el as HTMLVideoElement & HTMLCanvasElement;
  const tela = document.createElement('canvas');
  tela.width = imagem.videoWidth || imagem.width || 1;
  tela.height = imagem.videoHeight || imagem.height || 1;
  const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
  pincel.drawImage(imagem, 0, 0);
  return [...pincel.getImageData(Math.floor(tela.width * 0.8), Math.floor(tela.height * 0.06), 1, 1).data].slice(0, 3);
};
const jogosNaTela = async (aba: Aba) =>
  Promise.all((await videos(aba).all()).map(async (v) => jogoDaCor(await v.evaluate(cor))));
const naTela = (aba: Aba, ...jogos: Jogo[]) => expect.poll(() => jogosNaTela(aba), { timeout: 20_000 }).toEqual(jogos);

describe('assistir', () => {
  test('um vídeo, o outro em miniatura; + põe lado a lado, fechar tira, a miniatura troca; tela cheia', async () => {
    await transmissor('Kaio', 'moba');
    await transmissor('Nina', 'tiro');
    const leo = await pessoa('Leo');

    // Abre sozinho a mais antiga, com o nome de título e o aviso de que não há som (RN-06).
    await naTela(leo, 'moba');
    expect(await titulos(leo)).toEqual(['Kaio']);
    expect(await leo.page.getByText('Sem som', { exact: true }).count()).toBe(1);
    expect(await videos(leo).evaluate((v: HTMLVideoElement) => [v.muted, getComputedStyle(v).objectFit])).toEqual([
      true,
      'contain',
    ]);
    // Quem nunca foi visto é só o nome no escuro (RN-04: nada de imagem ao vivo na miniatura).
    expect(await botao(leo, 'Ver Nina').textContent()).toBe('Nina');
    expect(await leo.page.locator('.mini video, .mini canvas').count()).toBe(0);
    expect(await botao(leo, 'Fechar este').count()).toBe(0);

    await videos(leo).evaluate((v) => Object.assign(v, { marcado: true }));
    await botao(leo, 'Ver Nina junto').click();
    await naTela(leo, 'moba', 'tiro');
    expect(await titulos(leo)).toEqual(['Kaio', 'Nina']);
    expect(await videos(leo).first().evaluate((v) => 'marcado' in v)).toBe(true); // o mesmo <video>
    const [a, b] = await Promise.all((await videos(leo).all()).map((v) => v.boundingBox()));
    expect(a && b && a.x + a.width <= b.x && a.height === b.height).toBe(true);

    await botao(leo, 'Fechar este').nth(1).click();
    await naTela(leo, 'moba');
    // A miniatura guarda o último quadro visto, parado.
    expect(jogoDaCor(await leo.page.locator('.mini canvas').evaluate(cor))).toBe('tiro');

    await botao(leo, 'Ver Nina').click();
    await naTela(leo, 'tiro');
    expect(await titulos(leo)).toEqual(['Nina']);
    expect(jogoDaCor(await leo.page.locator('.mini canvas').evaluate(cor))).toBe('moba');

    await botao(leo, 'Tela cheia').click();
    await expect.poll(() => leo.page.evaluate(() => document.fullscreenElement?.querySelector('video') !== null && document.fullscreenElement !== null)).toBe(true);
    await leo.page.evaluate(() => document.exitFullscreen());

    await leo.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await botao(leo, 'Copiar link').click();
    expect(await leo.page.evaluate(() => navigator.clipboard.readText())).toBe(`${endereco}/`);
    expect(leo.erros).toEqual([]);
  });

  test('sem conectar, avisa e Tentar de novo traz a imagem', async () => {
    await transmissor('Kaio', 'moba');
    const aba = await novaAba();
    // Sem nenhum quadro, como numa rede que bloqueia a conexão direta.
    await aba.page.addInitScript(() => {
      const original = RTCPeerConnection.prototype.getStats;
      Object.assign(window, {
        __soltar: () => {
          RTCPeerConnection.prototype.getStats = original;
        },
      });
      RTCPeerConnection.prototype.getStats = (async () => new Map()) as never;
    });
    await pessoa('Leo', aba);
    await expect
      .poll(() => aba.page.getByText('Não consegui conectar').count(), { timeout: 45_000, interval: 500 })
      .toBe(1);
    await aba.page.evaluate(() => (window as never as { __soltar(): void }).__soltar());
    await botao(aba, 'Tentar de novo').click();
    await naTela(aba, 'moba');
    expect(await aba.page.getByText('Não consegui conectar').count()).toBe(0);
    expect(aba.erros).toEqual([]);
  });

  test('quem transmitia sai e a sala volta a ficar vazia', async () => {
    const kaio = await transmissor('Kaio', 'moba');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');
    await kaio.page.close();
    await expect.poll(() => leo.page.getByRole('heading', { name: 'Ninguém no ar' }).isVisible()).toBe(true);
    expect(leo.erros).toEqual([]);
  });
});

// As cenas do demo, com os cinco nomes, no PC e na tela estreita.
describe('cenas de quem assiste', () => {
  // Nenhuma imagem é cortada: cada vídeo com quadro, contido, e dentro da janela.
  const inteiros = (aba: Aba) =>
    videos(aba).evaluateAll((todos) =>
      (todos as HTMLVideoElement[]).map((v) => {
        const r = v.getBoundingClientRect();
        const dentro = r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
        return v.videoWidth > 0 && getComputedStyle(v).objectFit === 'contain' && dentro && r.height > 60;
      }),
    );

  const cenas = [
    ['um', 1],
    ['dois', 2],
    ['quatro', 4],
    ['falhou', 1],
    ['queda-ar', 1],
  ] as const;

  test.each(cenas)('%s', async (cena, quantos) => {
    await conferirCena(endereco, cena, async (aba, nome) => {
      await expect.poll(() => inteiros(aba)).toEqual(Array(quantos).fill(true));
      expect((await titulos(aba))[0]).toBe(nome);
      expect(await aba.page.locator('.palco .nome, h2.nome').first().getAttribute('title')).toBe(nome);
    });
  });
});
