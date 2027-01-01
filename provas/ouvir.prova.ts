// O "Pronto quando" do bloco 7: o tom certo chega, só um é ouvido, o botão troca e desligar o som na origem
// avisa a todos sem piscar a imagem. Nada sai nos alto-falantes: o Chrome das provas é mudo.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { type Aba, fecharAbas, fecharChrome, novaAba } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-ouvir-'));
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

// Os mesmos de `fonte-falsa.ts`.
const TONS = { moba: 440, tiro: 660 } as const;

async function transmissor(nome: string, jogo: Jogo): Promise<Aba> {
  const aba = await novaAba();
  await aba.page.goto(`${endereco}/?apoio=${nome}&falso=${jogo}`);
  await aba.page.waitForFunction(() => '__prova' in window);
  await expect
    .poll(() => aba.recebidas.some((m) => m.startsWith('{"tipo":"sala"')), { timeout: 15_000 })
    .toBe(true);
  await aba.page.evaluate(() => (window as never as { __prova: { transmitir(): Promise<boolean> } }).__prova.transmitir());
  await expect.poll(() => aba.recebidas.join(), { timeout: 15_000 }).toContain('"noAr":true');
  return aba;
}

async function pessoa(apelido: string): Promise<Aba> {
  const aba = await novaAba();
  await aba.page.goto(`${endereco}/`);
  await aba.page.getByLabel('Seu apelido').fill(apelido);
  await aba.page.getByLabel('Seu apelido').press('Enter');
  return aba;
}

const botao = (aba: Aba, nome: string) => aba.page.getByRole('button', { name: nome, exact: true });
const apertar = async (aba: Aba, nome: string) => {
  await aba.page.mouse.move(600, 300);
  await aba.page.mouse.move(610, 300);
  await botao(aba, nome).click();
};

// De cada vídeo que não está mudo, o tom mais forte (Hz) da própria trilha; 0 se não chega som.
const ouvidos = (aba: Aba) =>
  aba.page.evaluate(async () => {
    const saida: number[] = [];
    for (const video of document.querySelectorAll<HTMLVideoElement>('.palco video')) {
      if (video.muted || video.paused) continue;
      const midia = video.srcObject as MediaStream;
      if (!midia.getAudioTracks().length) continue;
      const contexto = new AudioContext();
      await contexto.resume();
      const analise = contexto.createAnalyser();
      analise.fftSize = 8192;
      contexto.createMediaStreamSource(midia).connect(analise);
      await new Promise((pronto) => setTimeout(pronto, 600));
      const niveis = new Float32Array(analise.frequencyBinCount);
      analise.getFloatFrequencyData(niveis);
      const maior = niveis.indexOf(Math.max(...niveis));
      saida.push((niveis[maior] as number) > -70 ? (maior * contexto.sampleRate) / analise.fftSize : 0);
      await contexto.close();
    }
    return saida;
  });

const ouve = (aba: Aba, ...jogos: (keyof typeof TONS)[]) =>
  expect
    .poll(
      async () => (await ouvidos(aba)).map((hz) => Object.entries(TONS).find(([, t]) => Math.abs(hz - t) < 15)?.[0] ?? hz),
      { timeout: 20_000, interval: 500 },
    )
    .toEqual(jogos);

// Anota o maior buraco entre quadros e qualquer troca da imagem a partir daqui.
const vigiar = (aba: Aba) =>
  aba.page.evaluate(() => {
    const video = document.querySelector('.palco video') as HTMLVideoElement;
    const midia = video.srcObject;
    const visto = { buraco: 0, quadros: 0, trocou: false };
    let antes = performance.now();
    const olhar = (agora: number) => {
      visto.buraco = Math.max(visto.buraco, agora - antes);
      antes = agora;
      visto.quadros++;
      visto.trocou ||= !video.isConnected || video.srcObject !== midia;
      video.requestVideoFrameCallback(olhar);
    };
    video.requestVideoFrameCallback(olhar);
    Object.assign(window, { __visto: visto });
  });
const visto = (aba: Aba) =>
  aba.page.evaluate(() => (window as never as { __visto: { buraco: number; quadros: number; trocou: boolean } }).__visto);

describe('ouvir no navegador', () => {
  test('chega o tom de quem se vê; com dois, um só; o botão troca', async () => {
    await transmissor('Kaio', 'moba');
    await transmissor('Nina', 'tiro');
    const leo = await pessoa('Leo');
    await ouve(leo, 'moba');
    await apertar(leo, 'Ver Nina junto');
    await ouve(leo, 'tiro');
    await apertar(leo, 'Ouvir este'); // o único assim é o de Kaio
    await ouve(leo, 'moba');
    await apertar(leo, 'Tirar o som');
    await ouve(leo);
    expect(leo.erros).toEqual([]);
  });

  test('desligar o som na origem mostra "Sem som" a todos em até 2 s, sem piscar a imagem', async () => {
    const kaio = await transmissor('Kaio', 'moba');
    const abas = [await pessoa('Leo'), await pessoa('Bia')];
    for (const aba of abas) await ouve(aba, 'moba');
    for (const aba of abas) await vigiar(aba);
    const ofertas = () => kaio.enviadas.map(String).filter((m) => m.includes('"type":"offer"')).length;
    const antes = ofertas();
    await new Promise((pronto) => setTimeout(pronto, 500));

    const desligado = Date.now();
    await kaio.page.evaluate(() => (window as never as { __prova: { semSom(): void } }).__prova.semSom());
    await Promise.all(
      abas.map((aba) => aba.page.getByText('Sem som', { exact: true }).waitFor({ state: 'visible', timeout: 2000 })),
    );
    console.log(`"Sem som" nos dois em ${Date.now() - desligado} ms`);
    expect(Date.now() - desligado).toBeLessThan(2000);
    await new Promise((pronto) => setTimeout(pronto, 1500));

    for (const aba of abas) {
      const imagem = await visto(aba);
      console.log(`quadros: ${imagem.quadros}, maior buraco: ${Math.round(imagem.buraco)} ms`);
      expect(imagem.trocou).toBe(false);
      expect(imagem.quadros).toBeGreaterThan(20);
      expect(imagem.buraco).toBeLessThan(500);
      await ouve(aba);
      expect(aba.erros).toEqual([]);
    }
    expect(ofertas()).toBe(antes);
  });
});
