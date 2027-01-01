// O vídeo direto entre quatro pessoas, num Chrome de verdade, com a fonte falsa no lugar da tela.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { CORES, FAIXA, type Jogo } from '../src/app/demo/fonte-falsa';
import { type Aba, fecharAbas, fecharChrome, novaAba } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-video-'));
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

interface Estado {
  eu: string | null;
  transmissoes: string[];
  vistas: { id: string; estado: string; largura?: number; altura?: number; quadros?: number; bytes?: number }[];
  envios: { id: string; estado: string; bytes?: number; codec?: string; preferencia?: string }[];
}

const chamar = <T>(aba: Aba, nome: string, ...valores: string[]): Promise<T> =>
  aba.page.evaluate(
    ([funcao, argumentos]) =>
      (window as never as { __prova: Record<string, (...a: string[]) => never> }).__prova[funcao as string](
        ...(argumentos as string[]),
      ),
    [nome, valores] as const,
  );
const estado = (aba: Aba) => chamar<Estado>(aba, 'estado');

// Conta toda conexão de vídeo que a página criar, sem depender do que o site diz de si.
const conexoes = (aba: Aba) =>
  aba.page.evaluate(() => {
    const todas = (window as never as { __conexoes: RTCPeerConnection[] }).__conexoes;
    return { criadas: todas.length, abertas: todas.filter((c) => c.signalingState !== 'closed').length };
  });

async function abrir(nome: string, jogo: Jogo, extra = ''): Promise<Aba & { id: string }> {
  const aba = await novaAba();
  await aba.page.addInitScript(() => {
    const todas: RTCPeerConnection[] = [];
    const Original = RTCPeerConnection;
    window.RTCPeerConnection = class extends Original {
      constructor(configuracao?: RTCConfiguration) {
        super(configuracao);
        todas.push(this);
      }
    };
    Object.assign(window, { __conexoes: todas });
  });
  await aba.page.goto(`${endereco}/?apoio=${nome}&falso=${jogo}${extra}`);
  await aba.page.waitForFunction(() => '__prova' in window);
  // A primeira resposta da sala, com o servidor ainda frio, passa de 1 s; o prazo é o das outras provas.
  await expect.poll(async () => (await estado(aba)).eu, { timeout: 15_000 }).not.toBeNull();
  return Object.assign(aba, { id: (await estado(aba)).eu as string });
}

// Lê um ponto da faixa de cor de cada <video> e quantos quadros ele já mostrou.
const olhar = (aba: Aba) =>
  aba.page.locator('video').evaluateAll(
    (videos, faixa) =>
      (videos as HTMLVideoElement[]).map((video) => {
        const tela = document.createElement('canvas');
        tela.width = video.videoWidth || 1;
        tela.height = video.videoHeight || 1;
        const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
        pincel.drawImage(video, 0, 0);
        const ponto = pincel.getImageData(Math.floor(tela.width * 0.8), Math.floor((tela.height * faixa) / 2), 1, 1);
        return {
          id: video.dataset.id ?? '',
          cor: [...ponto.data].slice(0, 3),
          quadros: video.getVideoPlaybackQuality().totalVideoFrames,
        };
      }),
    FAIXA,
  );

// O jogo cuja cor mais se parece com a lida; a compressão muda um pouco os valores.
function jogoDaCor(cor: number[]): string {
  const [nome, distancia] = Object.entries(CORES)
    .map(([jogo, hex]) => {
      const alvo = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
      return [jogo, Math.hypot(...alvo.map((v, i) => v - (cor[i] ?? 0)))] as const;
    })
    .sort((a, b) => a[1] - b[1])[0] as readonly [string, number];
  return distancia < 60 ? nome : `nenhum (${cor.join(',')})`;
}

const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));

// Os quadros sobem em todos os vídeos da página, e cada um tem a cor de quem o manda.
async function conferirImagens(aba: Aba, esperadas: Record<string, Jogo>) {
  await expect
    .poll(async () => Object.fromEntries((await olhar(aba)).map((v) => [v.id, jogoDaCor(v.cor)])), { timeout: 20_000 })
    .toEqual(esperadas);
  const antes = await olhar(aba);
  await pausa(1000);
  const depois = await olhar(aba);
  for (const video of antes) {
    const novo = depois.find((v) => v.id === video.id);
    expect((novo?.quadros ?? 0) - video.quadros, `quadros de ${esperadas[video.id]} em 1 s`).toBeGreaterThan(5);
  }
}

const MENSAGENS = ['entrar', 'apelido', 'transmitir', 'parar', 'assistir', 'sinal'];

// Só texto pequeno de controle: nada de vídeo passa pelo servidor (RN-11).
function conferirEnviadas(abas: Aba[]): number {
  let maior = 0;
  for (const dado of abas.flatMap((a) => a.enviadas)) {
    expect(typeof dado).toBe('string');
    const texto = dado as string;
    maior = Math.max(maior, Buffer.byteLength(texto));
    if (texto === 'p') continue;
    const mensagem = JSON.parse(texto);
    expect(MENSAGENS).toContain(mensagem.tipo);
    if (mensagem.tipo === 'sinal') expect(['descricao', 'candidato']).toEqual(expect.arrayContaining(Object.keys(mensagem.dados)));
  }
  expect(maior).toBeLessThanOrEqual(65_536);
  return maior;
}

async function esconder(aba: Aba, escondida: boolean) {
  await aba.page.evaluate((valor) => {
    // Sem janela, o Chrome não esconde aba nenhuma: o estado é trocado e o aviso é o de sempre.
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valor });
    document.dispatchEvent(new Event('visibilitychange'));
  }, escondida ? 'hidden' : 'visible');
}

describe('o vídeo direto', () => {
  test('dois transmitem, dois assistem aos dois; escondida não recebe; sem plateia, nada', async () => {
    const kaio = await abrir('Kaio', 'moba');
    expect(await chamar(kaio, 'transmitir')).toBe(true);
    await pausa(1000);
    expect(await conexoes(kaio)).toEqual({ criadas: 0, abertas: 0 });

    const nina = await abrir('Nina', 'tiro');
    expect(await chamar(nina, 'transmitir')).toBe(true);
    const espectadores = [await abrir('Leo', 'corrida'), await abrir('Bia', 'fazenda')];
    const esperadas: Record<string, Jogo> = { [kaio.id]: 'moba', [nina.id]: 'tiro' };
    const inicio = Date.now();
    for (const aba of espectadores) {
      await expect.poll(async () => (await estado(aba)).transmissoes.length).toBe(2);
      // Abre a mais antiga sozinho; a outra entra junto.
      await chamar(aba, 'junto', nina.id);
    }
    for (const aba of espectadores) await conferirImagens(aba, esperadas);
    console.log(`4 vídeos na tela dos espectadores em ${Date.now() - inicio} ms`);

    const [leo, bia] = espectadores as [(typeof espectadores)[0], (typeof espectadores)[0]];
    const para = async (transmissor: Aba, quem: string) =>
      (await estado(transmissor)).envios.filter((e) => e.id === quem);
    const [envio] = await para(kaio, leo.id);
    expect(envio?.codec).toMatch(/^video\/H264/);
    expect(envio?.preferencia).toBe('maintain-resolution');
    expect(envio?.bytes).toBeGreaterThan(0);
    console.log(`codec: ${envio?.codec}`);

    // Aba escondida: o envio para ela para, e o da outra continua.
    const escondeu = Date.now();
    await esconder(leo, true);
    await expect
      .poll(
        async () =>
          (await para(kaio, leo.id)).length + (await para(nina, leo.id)).length + (await conexoes(leo)).abertas,
        { timeout: 4000, interval: 100 },
      )
      .toBe(0);
    const zerou = Date.now() - escondeu;
    expect(zerou).toBeLessThanOrEqual(4000);
    console.log(`envio para a aba escondida zerado em ${zerou} ms`);
    expect(await leo.page.locator('video').count()).toBe(0);
    await conferirImagens(bia, esperadas);

    const voltou = Date.now();
    await esconder(leo, false);
    await conferirImagens(leo, esperadas);
    console.log(`imagem de volta em até ${Date.now() - voltou} ms (inclui 1 s de contagem de quadros)`);

    // Sem plateia, zero conexões, mesmo com os dois ainda no ar.
    for (const aba of [leo, bia, kaio, nina]) await esconder(aba, true);
    await expect
      .poll(async () => (await Promise.all([kaio, nina, leo, bia].map(conexoes))).map((c) => c.abertas), {
        timeout: 10_000,
      })
      .toEqual([0, 0, 0, 0]);
    expect((await estado(kaio)).envios).toEqual([]);
    expect((await estado(bia)).transmissoes).toHaveLength(2);

    console.log(`maior mensagem ao servidor: ${conferirEnviadas([kaio, nina, leo, bia])} bytes`);
    for (const aba of [kaio, nina, leo, bia]) expect(aba.erros).toEqual([]);
  });

  test('com 300 kbps a imagem perde detalhe e mantém a largura', async () => {
    const kaio = await abrir('Kaio', 'moba', '&teto=300');
    expect(await chamar(kaio, 'transmitir')).toBe(true);
    const leo = await abrir('Leo', 'tiro');
    const vista = async () => (await estado(leo)).vistas[0];
    await expect.poll(async () => (await vista())?.estado, { timeout: 20_000 }).toBe('vendo');

    const primeira = await vista();
    const inicio = Date.now();
    const larguras = new Set<number | undefined>();
    for (let i = 0; i < 20; i++) {
      await pausa(1000);
      larguras.add((await vista())?.largura);
    }
    const ultima = await vista();
    const segundos = (Date.now() - inicio) / 1000;
    const kbps = ((ultima?.bytes ?? 0) - (primeira?.bytes ?? 0)) / 125 / segundos;
    const fps = ((ultima?.quadros ?? 0) - (primeira?.quadros ?? 0)) / segundos;
    console.log(
      `teto 300 kbps: ${kbps.toFixed(0)} kbps recebidos, ${fps.toFixed(1)} fps, larguras ${[...larguras].join(' ')}, altura ${ultima?.altura}`,
    );
    expect([...larguras]).toEqual([1280]);
    expect(kbps).toBeLessThan(500); // o teto valeu de verdade
    expect(fps).toBeGreaterThan(1);
    await conferirImagens(leo, { [kaio.id]: 'moba' });
  });
});
