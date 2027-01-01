// O que todas as telas usam. O HTML daqui e das telas é fixo: dado de pessoa só entra por textContent, value e title.
import { limparApelido, passouDoLimite } from '../../regras/apelido';

export const celular = matchMedia('(max-width: 699px)'); // a disposição das telas, não o aparelho

export const MARCA = '<div class="marca"><i class="figs"></i><b>goroseitv</b></div>';

// Ícones de design/visualizador/r1.js e r16.js.
const DESENHOS = {
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  tela: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 13V7.5M9.5 9.5 12 7l2.5 2.5"/>',
  cheia: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  som: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mudo: '<path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/>',
  fps: '<path d="M4 18a9 9 0 1 1 16 0M12 14l4-5"/>',
  gente: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 5a3.5 3.5 0 0 1 0 6.5M18.5 14.5c2 .8 3 2.7 3.3 5.5"/>',
  erro: '<path d="M12 4 2.5 20h19zM12 10v4M12 17h.01"/>',
  parar: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>',
};

export const ic = (nome: keyof typeof DESENHOS): string =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${DESENHOS[nome]}</svg>`;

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

// O erro leva ícone e fica mais: quem volta da janela de escolha precisa de tempo para ler.
export function toast(texto: string, erro = false): void {
  const aviso = document.getElementById('toast') as HTMLElement;
  aviso.textContent = texto;
  if (erro) aviso.insertAdjacentHTML('afterbegin', ic('erro'));
  clearTimeout(sumir);
  sumir = setTimeout(
    () => {
      aviso.textContent = '';
    },
    erro ? 6000 : 1800,
  );
}

// Nome grande encolhe até caber, no mínimo 28 px; o que sobrar vira reticências.
export function encolher(elemento: HTMLElement): void {
  elemento.style.fontSize = '';
  for (let px = Number.parseFloat(getComputedStyle(elemento).fontSize); px > 28; px -= 2) {
    if (elemento.scrollWidth <= elemento.clientWidth) break;
    elemento.style.fontSize = `${Math.max(28, px - 2)}px`;
  }
}

// RN-02: passou do limite, o campo já mostra o nome como ficará. Durante a composição do teclado, espera o fim.
export function cortarApelido(campo: HTMLInputElement): void {
  const cortar = (evento: Event) => {
    if ((evento as InputEvent).isComposing || !passouDoLimite(campo.value)) return;
    campo.value = limparApelido(campo.value) ?? '';
    toast('Até 20 letras');
  };
  campo.addEventListener('input', cortar);
  campo.addEventListener('compositionend', cortar);
}

// A faixa no alto da tela; `null` tira.
export function avisar(tela: Element, texto: string | null): void {
  let faixa = tela.querySelector('.faixa-aviso');
  if (!texto) {
    faixa?.remove();
    return;
  }
  if (!faixa) {
    faixa = document.createElement('div');
    faixa.className = 'faixa-aviso';
    faixa.setAttribute('role', 'alert');
    tela.append(faixa);
  }
  faixa.textContent = texto;
}

export async function copiarLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(`${location.origin}/`);
    toast('Link copiado');
  } catch {
    toast('Copie o endereço da barra do navegador');
  }
}
