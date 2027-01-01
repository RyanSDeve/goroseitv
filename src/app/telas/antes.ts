// Antes de transmitir (R9, variação A, No telão), só na primeira vez neste navegador.
import { achar, MARCA, montar } from './pecas';

const CHAVE = 'goroseitv.visto';

export function jaViu(): boolean {
  try {
    return localStorage.getItem(CHAVE) !== null;
  } catch {
    return false;
  }
}

export function marcarVisto(): void {
  try {
    localStorage.setItem(CHAVE, '1');
  } catch {
    // Sem armazenamento, o aviso aparece de novo.
  }
}

export function antes(raiz: HTMLElement, acoes: { aoEscolher: () => void; aoCancelar: () => void }) {
  const tela = montar(
    raiz,
    'T AN1',
    `<div class="topo">${MARCA}</div>
    <div class="telao"><h1>Antes de começar</h1><p>O navegador vai pedir para você escolher a janela.</p><div class="fila"><button type="button" class="bt claro">Escolher janela</button><button type="button" class="bt vazado">Cancelar</button></div></div>
    <i class="figs plateia"></i>`,
  );
  achar(tela, '.claro').addEventListener('click', acoes.aoEscolher);
  achar(tela, '.vazado').addEventListener('click', acoes.aoCancelar);
  // No documento: o botão que abriu esta tela já saiu, e o foco não está em nada dela.
  const tecla = (evento: KeyboardEvent) => {
    if (evento.key === 'Escape') acoes.aoCancelar();
  };
  document.addEventListener('keydown', tecla);
  return { tela, soltar: () => document.removeEventListener('keydown', tecla) };
}
