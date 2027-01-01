// O "Pronto quando" do bloco 6: com o upload apertado de propósito o envio cabe no limite e depois volta,
// e a qualidade muda ao vivo. A tela é inventada (ruído de 1920x1080, que não obedece a pedido de tamanho).
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { argumentos, conferirDesenho, fecharChrome, novaAba, PRINTS } from './navegador';
import { criarRede, fecharRedes, type Rede } from './rede';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-banda-'));
const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));
const AVISO = /Sua internet está fraca/;

interface Pessoa {
  page: Page;
  rede: Rede;
  erros: string[];
  enviadas: (string | Buffer)[];
}
let porta: number;
let kaio: Pessoa;
let plateia: Pessoa[];

// No lugar da janela escolhida: blocos de ruído, que o codificador não consegue apertar.
async function telaDeRuido(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pedidos: unknown[] = [];
    Object.assign(window, { __pedidos: pedidos });
    navigator.mediaDevices.getDisplayMedia = async (restricoes) => {
      pedidos.push(restricoes?.video);
      const ruidos = Array.from({ length: 12 }, () => {
        const pequeno = Object.assign(document.createElement('canvas'), { width: 320, height: 180 });
        const pincel = pequeno.getContext('2d') as CanvasRenderingContext2D;
        const imagem = pincel.createImageData(320, 180);
        for (let i = 0; i < imagem.data.length; i++) imagem.data[i] = i % 4 === 3 ? 255 : Math.random() * 256;
        pincel.putImageData(imagem, 0, 0);
        return pequeno;
      });
      const tela = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
      const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
      pincel.imageSmoothingEnabled = false;
      let quadro = 0;
      setInterval(() => {
        quadro++;
        // Leve: quase nada muda, e o codificador dá conta de 60 quadros.
        if (!(window as never as { __leve?: boolean }).__leve) {
          pincel.drawImage(ruidos[quadro % ruidos.length] as HTMLCanvasElement, 0, 0, 1920, 1080);
          return;
        }
        pincel.fillStyle = '#101418';
        pincel.fillRect(0, 0, 1920, 1080);
        pincel.fillStyle = '#e89a00';
        pincel.fillRect((quadro * 9) % 1920, 500, 80, 80);
      }, 1000 / 60);
      return tela.captureStream(60);
    };
  });
}

// Guarda as conexões, para ler o que sai.
const guardarPares = (page: Page) =>
  page.addInitScript(() => {
    const pares: RTCPeerConnection[] = [];
    const Original = window.RTCPeerConnection;
    Object.assign(window, { __pares: pares });
    window.RTCPeerConnection = class extends Original {
      constructor(configuracao?: RTCConfiguration) {
        super(configuracao);
        pares.push(this);
      }
    };
  });

async function chegar(preparar: (page: Page) => Promise<unknown> = async () => {}): Promise<Pessoa> {
  const rede = await criarRede(porta);
  const { page, erros, enviadas } = await novaAba();
  await rede.vestir(page);
  await preparar(page);
  return { page, rede, erros, enviadas };
}

const bytesEnviados = () =>
  kaio.page.evaluate(async () => {
    let total = 0;
    for (const pc of (window as never as { __pares: RTCPeerConnection[] }).__pares) {
      if (pc.connectionState === 'closed') continue;
      (await pc.getStats()).forEach((r) => {
        // O reenvio do que se perdeu fica de fora: a rede de mentira descarta em vez de enfileirar, e ele incha.
        if (r.type === 'outbound-rtp' && r.kind === 'video') total += r.bytesSent - (r.retransmittedBytesSent ?? 0);
      });
    }
    return total;
  });

async function saindo(ms = 2000): Promise<number> {
  const antes = await bytesEnviados();
  const inicio = Date.now();
  await pausa(ms);
  return ((await bytesEnviados()) - antes) * 8 / (Date.now() - inicio); // kbps
}

// A soma do que o app deixa cada envio mandar, em kbps.
const liberado = () =>
  kaio.page.evaluate(() =>
    (window as never as { __pares: RTCPeerConnection[] }).__pares
      .filter((pc) => pc.connectionState !== 'closed')
      .reduce((soma, pc) => soma + (pc.getSenders()[0]?.getParameters().encodings[0]?.maxBitrate ?? 0) / 1000, 0),
  );

interface Recebido {
  largura?: number;
  altura?: number;
  quadros?: number;
}
const recebido = async (p: Pessoa): Promise<Recebido> =>
  p.page.evaluate(
    async () =>
      (await (window as never as { __prova: { estado(): Promise<{ vistas: Recebido[] }> } }).__prova.estado())
        .vistas[0] ?? {},
  );

const botao = (nome: string | RegExp) => kaio.page.getByRole('button', { name: nome, exact: typeof nome === 'string' });
async function transmitir(): Promise<void> {
  await botao('Transmitir').click();
  await botao('Parar').waitFor();
}
const mexer = async () => {
  await kaio.page.mouse.move(600, 300);
  await kaio.page.mouse.move(610, 300);
};

beforeAll(async () => {
  mkdirSync(PRINTS, { recursive: true });
  argumentos.push('--disable-features=WebRtcHideLocalIpsWithMdns');
  porta = await portaLivre();
  await subir({ pasta: 'dist/demo', porta, estado: join(temporaria, 'estado'), registro: join(temporaria, 'registro') });

  kaio = await chegar(async (page) => {
    await telaDeRuido(page);
    await guardarPares(page);
    await page.addInitScript(() => localStorage.setItem('goroseitv.visto', '1'));
  });
  await kaio.page.goto(`${kaio.rede.endereco}/`);
  await kaio.page.getByLabel('Seu apelido').fill('Kaio');
  await kaio.page.getByLabel('Seu apelido').press('Enter');
  await transmitir();

  plateia = [];
  for (const apelido of ['Leo', 'Bia']) {
    const pessoa = await chegar();
    await pessoa.page.goto(`${pessoa.rede.endereco}/?apoio=${apelido}`);
    await pessoa.page.waitForFunction(() => document.querySelector('video')?.videoWidth, undefined, { timeout: 30_000 });
    plateia.push(pessoa);
  }
});

afterAll(async () => {
  await fecharChrome();
  await fecharRedes();
  await parar();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

describe('bitrate e qualidade', () => {
  test('apertado a um terço, cabe no limite em até 15 s; solto, volta a 80% em até 60 s', async () => {
    await pausa(25_000); // a estimativa do Chrome assenta
    const normal = await saindo(5000);
    const antes = await Promise.all(plateia.map(recebido));
    const limite = Math.round(normal / 3);
    console.log(`saindo: ${Math.round(normal)} kbps; limite: ${limite} kbps`);
    // Abaixo disto o mínimo de 1 Mbps por pessoa não caberia no limite, e a prova não valeria.
    expect(limite).toBeGreaterThan(2200);

    kaio.rede.limitar(limite);
    let inicio = Date.now();
    await expect
      .poll(async () => (await liberado()) <= limite && (await saindo()) <= limite * 1.05, { timeout: 15_000, interval: 100 })
      .toBe(true);
    console.log(`dentro do limite em ${Date.now() - inicio} ms`);
    await expect.poll(() => kaio.page.getByText(AVISO).isVisible(), { timeout: 20_000 }).toBe(true);
    console.log(`aviso de internet fraca em ${Date.now() - inicio} ms`);
    await kaio.page.screenshot({ path: `${PRINTS}/internet-fraca.png`, animations: 'disabled' });
    expect(await conferirDesenho(kaio.page)).toEqual([]);

    const meio = await Promise.all(plateia.map(recebido));
    await pausa(3000);
    for (const [i, pessoa] of plateia.entries()) {
      const agora = await recebido(pessoa);
      console.log(`apertado: ${agora.largura}x${agora.altura}, ${((agora.quadros ?? 0) - (meio[i]?.quadros ?? 0)) / 3} fps`);
      expect(agora.quadros).toBeGreaterThan(meio[i]?.quadros ?? Number.MAX_SAFE_INTEGER);
      expect(agora.largura).toBe(antes[i]?.largura);
    }

    kaio.rede.limitar(0);
    inicio = Date.now();
    await expect.poll(() => saindo(), { timeout: 60_000, interval: 500 }).toBeGreaterThanOrEqual(normal * 0.8);
    console.log(`80% de volta em ${Date.now() - inicio} ms`);
    await expect.poll(() => kaio.page.getByText(AVISO).count(), { timeout: 180_000, interval: 1000 }).toBe(0);
    console.log(`aviso saiu em ${Date.now() - inicio} ms`);
    expect(kaio.erros).toEqual([]);
  }, 300_000);

  test('720p a 30 muda o recebido sem nova conexão, e continua salvo ao recarregar', async () => {
    const leo = plateia[0] as Pessoa;
    const fps = async () => {
      const antes = (await recebido(leo)).quadros ?? 0;
      await pausa(3000);
      return (((await recebido(leo)).quadros ?? 0) - antes) / 3;
    };
    const ofertas = () => kaio.enviadas.map(String).filter((m) => m.includes('"type":"offer"')).length;
    await kaio.page.evaluate(() => Object.assign(window, { __leve: true })); // o ruído não deixa medir quadros
    await expect.poll(async () => (await recebido(leo)).largura).toBe(1920);
    await pausa(3000);
    const antesFps = await fps();
    const antes = ofertas();

    await mexer();
    await botao('1080p 60').click();
    // Aberto, o balão fica por cima da imagem e do nome: o que vale é nada sair da janela.
    for (const tamanho of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
      { width: 320, height: 568 },
    ]) {
      await kaio.page.setViewportSize(tamanho);
      await expect.poll(async () => (await conferirDesenho(kaio.page)).filter((f) => !f.includes(' cobre '))).toEqual([]);
      const caixa = await kaio.page.getByRole('group', { name: 'Qualidade' }).boundingBox();
      expect(caixa && caixa.x >= 0 && caixa.x + caixa.width <= tamanho.width && caixa.y >= 0).toBe(true);
      await kaio.page.screenshot({ path: `${PRINTS}/qualidade-${tamanho.width}.png`, animations: 'disabled' });
    }
    await kaio.page.setViewportSize({ width: 1280, height: 720 });
    // Com o balão aberto, os controles não somem.
    await pausa(3500);
    expect(await kaio.page.locator('.m-tela.quieto').count()).toBe(0);
    await botao('720p').click();
    await botao('30 fps').click();
    await kaio.page.keyboard.press('Escape');
    expect(await kaio.page.getByRole('group', { name: 'Qualidade' }).isVisible()).toBe(false);
    expect(await botao('720p 30').count()).toBe(1);

    await expect.poll(async () => (await recebido(leo)).largura, { timeout: 15_000 }).toBe(1280);
    const depoisFps = await fps();
    console.log(`fps recebido: ${antesFps} antes, ${depoisFps} depois`);
    expect(antesFps).toBeGreaterThan(33);
    expect(depoisFps).toBeLessThanOrEqual(33);
    expect(ofertas()).toBe(antes);

    await kaio.page.reload();
    await expect.poll(() => botao('Transmitir').count()).toBe(1);
    await transmitir();
    expect(await botao('720p 30').count()).toBe(1);
    expect(await kaio.page.evaluate(() => (window as never as { __pedidos: unknown[] }).__pedidos)).toEqual([
      { width: { ideal: 1280, max: 1280 }, height: { ideal: 720, max: 720 }, frameRate: { ideal: 30, max: 30 } },
    ]);
    await expect.poll(async () => (await recebido(leo)).largura, { timeout: 30_000 }).toBe(1280);
    expect(kaio.erros).toEqual([]);
    for (const p of plateia) expect(p.erros).toEqual([]);
  }, 120_000);
});
