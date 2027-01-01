// O que todas as telas usam. O HTML daqui e das telas é fixo: dado de pessoa só entra por textContent, value e title.

export const celular = matchMedia('(max-width: 699px)'); // a disposição das telas, não o aparelho

export const MARCA = '<div class="marca"><i class="figs"></i><b>goroseitv</b></div>';

// Troca o que está na tela pela próxima, já com a variação escolhida.
export function montar(raiz: HTMLElement, variacao: string, desenho: string): HTMLElement {
  const tela = document.createElement('div');
  tela.className = `m-tela ${variacao}${celular.matches ? ' cel' : ''}`;
  tela.innerHTML = desenho;
  raiz.replaceChildren(tela);
  return tela;
}

export const achar = <T extends Element = HTMLElement>(em: Element, seletor: string): T =>
  em.querySelector(seletor) as T;

let sumir: ReturnType<typeof setTimeout> | undefined;

export function toast(texto: string): void {
  const aviso = document.getElementById('toast') as HTMLElement;
  aviso.textContent = texto;
  clearTimeout(sumir);
  sumir = setTimeout(() => {
    aviso.textContent = '';
  }, 1800);
}

// Nome grande encolhe até caber, no mínimo 28 px; o que sobrar vira reticências.
export function encolher(elemento: HTMLElement): void {
  elemento.style.fontSize = '';
  for (let px = Number.parseFloat(getComputedStyle(elemento).fontSize); px > 28; px -= 2) {
    if (elemento.scrollWidth <= elemento.clientWidth) break;
    elemento.style.fontSize = `${Math.max(28, px - 2)}px`;
  }
}
