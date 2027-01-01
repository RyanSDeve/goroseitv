// O Chrome instalado, sem janela, com um contexto (perfil temporário e vazio) para cada pessoa.
import { mkdirSync } from 'node:fs';
import { type Browser, type BrowserContext, type BrowserContextOptions, chromium, type Page } from 'playwright-core';
import { expect } from 'vitest';
import { CORES, type Jogo } from '../src/app/demo/fonte-falsa';

export const PC = { width: 1280, height: 720 };
export const CELULAR = { width: 390, height: 844 };

let chrome: Browser | undefined;
/** Argumentos a mais para o Chrome; valem se postos antes da primeira aba. */
export const argumentos: string[] = [];
const contextos = new Set<BrowserContext>();

export interface Aba {
  page: Page;
  recebidas: string[]; // o que a sala mandou pelo WebSocket
  enviadas: (string | Buffer)[]; // o que a página mandou à sala
  erros: string[]; // erros da página, inclusive o que a política de conteúdo recusar
}

export async function novaAba(tamanho = PC, opcoes: BrowserContextOptions = {}): Promise<Aba> {
  chrome ??= await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio', ...argumentos] }); // nada sai nos alto-falantes
  const contexto = await chrome.newContext({ viewport: tamanho, ...opcoes });
  contextos.add(contexto);
  const page = await contexto.newPage();
  const recebidas: string[] = [];
  const enviadas: (string | Buffer)[] = [];
  const erros: string[] = [];
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => recebidas.push(String(payload)));
    ws.on('framesent', ({ payload }) => enviadas.push(payload));
  });
  page.on('pageerror', (erro) => erros.push(erro.message));
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text());
  });
  return { page, recebidas, enviadas, erros };
}

export async function fecharAbas() {
  await Promise.all([...contextos].map((c) => c.close()));
  contextos.clear();
}

export async function fecharChrome() {
  await fecharAbas();
  await chrome?.close();
  chrome = undefined;
}

// No lugar da janela de escolha do navegador, um canvas com a cor do jogo. Guarda como foi chamado.
export async function telaDeMentira(page: Page, jogo: Jogo): Promise<void> {
  await page.addInitScript((tinta) => {
    const pedidos: { evento: string | undefined; audio: unknown }[] = [];
    Object.assign(window, { __pedidos: pedidos, __desistir: false, __falhar: false });
    navigator.mediaDevices.getDisplayMedia = async (restricoes) => {
      // `window.event` só existe enquanto o clique está sendo tratado: depois de um `await`, some.
      pedidos.push({ evento: window.event?.type, audio: restricoes?.audio });
      if ((window as never as { __desistir: boolean }).__desistir) throw new DOMException('não', 'NotAllowedError');
      if ((window as never as { __falhar: boolean }).__falhar) throw new DOMException('não', 'NotReadableError');
      const tela = Object.assign(document.createElement('canvas'), { width: 1280, height: 720 });
      const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
      let quadro = 0;
      setInterval(() => {
        pincel.fillStyle = '#101418';
        pincel.fillRect(0, 0, 1280, 720);
        pincel.fillStyle = tinta;
        pincel.fillRect(0, 0, 1280, 90);
        pincel.fillRect((quadro++ * 9) % 1280, 300, 80, 80);
      }, 33);
      const midia = tela.captureStream(30);
      Object.assign(window, { __faixa: midia.getVideoTracks()[0] });
      return midia;
    };
  }, CORES[jogo]);
}

export async function comTelaDeMentira(jogo: Jogo, tamanho = PC): Promise<Aba> {
  const aba = await novaAba(tamanho);
  await telaDeMentira(aba.page, jogo);
  return aba;
}

// O jogo inventado cuja cor mais se parece com a lida; a compressão muda um pouco os valores.
export function jogoDaCor(cor: number[]): string {
  const [nome, distancia] = Object.entries(CORES)
    .map(([jogo, hex]) => {
      const alvo = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
      return [jogo, Math.hypot(...alvo.map((v, i) => v - (cor[i] ?? 0)))] as const;
    })
    .sort((a, b) => a[1] - b[1])[0] as readonly [string, number];
  return distancia < 60 ? nome : `nenhum (${cor.join(',')})`;
}

// Nada rola, nada sai da janela e nenhum texto ou controle cobre outro. O desenho de fundo não conta.
export async function conferirDesenho(page: Page): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const seletor = '.marca, button, input, h1, h2, p, .campo > span, .placar, .faixa-aviso, .balao, .semsom, .noar, .msg b';
    const itens = [...document.querySelectorAll<HTMLElement>(seletor)]
      .filter((el) => el.checkVisibility())
      .map((el) => ({ el, r: el.getBoundingClientRect(), nome: `${el.tagName}.${el.className}` }));
    const falhas: string[] = [];
    const raiz = document.documentElement;
    if (raiz.scrollWidth > innerWidth || raiz.scrollHeight > innerHeight) falhas.push('a página rola');
    for (const { r, nome } of itens) {
      if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
        falhas.push(`${nome} sai da janela`);
      }
    }
    // Espremida, a marca vaza da própria caixa e some por baixo dos botões.
    for (const marca of document.querySelectorAll('.marca')) {
      if (marca.scrollWidth > marca.clientWidth + 1) falhas.push('a marca está espremida');
    }
    for (const [i, a] of itens.entries()) {
      for (const b of itens.slice(i + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        // O + fica de propósito em cima da própria miniatura.
        const mini = a.el.closest('.mini');
        if (mini && mini === b.el.closest('.mini')) continue;
        const largura = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const altura = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (largura > 0.5 && altura > 0.5) falhas.push(`${a.nome} cobre ${b.nome}`);
      }
    }
    return falhas;
  });
}

// Os prints das cenas, para olhar com os olhos. Fora do git.
export const PRINTS = 'logs/cenas';

export const NOMES = {
  w: 'W'.repeat(20),
  jo: 'Jô',
  emoji: '🎮🔥 Téo 🌽',
  leo: 'LEOAAAAAAAAAAAO',
  nina: 'xX_NinaGamer_Xx',
};
export const TAMANHOS = { pc: PC, cel: CELULAR };

// Abre a cena com cada nome, nos dois tamanhos, guarda o print e confere o desenho.
export async function conferirCena(endereco: string, cena: string, olhar: (aba: Aba, nome: string) => Promise<void>) {
  mkdirSync(PRINTS, { recursive: true });
  for (const [tamanho, medidas] of Object.entries(TAMANHOS)) {
    const aba = await novaAba(medidas);
    for (const [chave, nome] of Object.entries(NOMES)) {
      await aba.page.goto(`${endereco}/?cena=${cena}&nome=${chave}`);
      await olhar(aba, nome);
      expect(await conferirDesenho(aba.page), `${cena} ${chave} ${tamanho}`).toEqual([]);
      await aba.page.screenshot({ path: `${PRINTS}/${cena}-${chave}-${tamanho}.png`, animations: 'disabled' });
    }
    expect(aba.erros).toEqual([]);
  }
}
