// A sala cheia (R6, variação A, Dez de dez). Quem está aqui está na fila e entra sozinho.
import { MARCA, montar } from './pecas';

export function cheia(raiz: HTMLElement, semFila = false): HTMLElement {
  const espera = semFila ? 'Tente de novo daqui a pouco.' : 'Assim que alguém sair, você entra sozinho.';
  return montar(
    raiz,
    'G CH1',
    `<i class="figs fundo"></i><div class="topo">${MARCA}</div>
    <div class="centro"><b class="placar">10/10</b><h1>Sala cheia</h1><p>${espera}</p></div>`,
  );
}
