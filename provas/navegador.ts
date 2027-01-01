// O Chrome instalado, sem janela, com um contexto (perfil temporário e vazio) para cada pessoa.
import { type Browser, type BrowserContext, chromium, type Page } from 'playwright-core';

export const PC = { width: 1280, height: 720 };
export const CELULAR = { width: 390, height: 844 };

let chrome: Browser | undefined;
const contextos = new Set<BrowserContext>();

export interface Aba {
  page: Page;
  recebidas: string[]; // o que a sala mandou pelo WebSocket
  enviadas: (string | Buffer)[]; // o que a página mandou à sala
  erros: string[]; // erros da página, inclusive o que a política de conteúdo recusar
}

export async function novaAba(tamanho = PC): Promise<Aba> {
  chrome ??= await chromium.launch({ channel: 'chrome', headless: true });
  const contexto = await chrome.newContext({ viewport: tamanho });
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

// Nada rola, nada sai da janela e nenhum texto ou controle cobre outro. O desenho de fundo não conta.
export async function conferirDesenho(page: Page): Promise<string[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => {
    const seletor = '.marca, button, input, h1, p, .campo > span, .placar, .faixa-aviso, .balao';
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
    for (const [i, a] of itens.entries()) {
      for (const b of itens.slice(i + 1)) {
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const largura = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const altura = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (largura > 0.5 && altura > 0.5) falhas.push(`${a.nome} cobre ${b.nome}`);
      }
    }
    return falhas;
  });
}
