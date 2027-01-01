// A sala sem ninguém no ar (R4, variação B, Telão aceso) e o instante antes de a sala responder.
import { botaoDeApelido, type Eu } from './apelido';
import { achar, celular, copiarLink, ic, MARCA, montar } from './pecas';

const COPIAR = `<button type="button" class="bt" data-copiar aria-label="Copiar link" title="Copiar link">${ic('link')}</button>`;
const TRANSMITIR = `<button type="button" class="bt forte" data-transmitir>${ic('tela')}Transmitir</button>`;
const CHAMAR = `<div class="base"><button type="button" class="bt forte" data-copiar>${ic('link')}<span>Chamar os amigos</span></button></div>`;

export const abrindo = (raiz: HTMLElement): HTMLElement => montar(raiz, 'N N2', `<div class="topo">${MARCA}</div>`);

export function vazia(raiz: HTMLElement, eu: Eu, transmitir?: () => void): HTMLElement {
  const pc = !celular.matches;
  const tela = montar(
    raiz,
    'N N2 NV',
    `<div class="topo">${MARCA}<div class="dir">${pc ? COPIAR + TRANSMITIR : ''}</div></div>
    <div class="telao"><h1>Ninguém no ar</h1><p>Deixe aberto: o vídeo aparece sozinho.</p></div>
    <i class="figs plateia"></i>${pc ? '' : CHAMAR}`,
  );
  achar(tela, '[data-copiar]').addEventListener('click', copiarLink);
  if (transmitir) tela.querySelector('[data-transmitir]')?.addEventListener('click', transmitir);
  botaoDeApelido(tela, eu);
  return tela;
}
