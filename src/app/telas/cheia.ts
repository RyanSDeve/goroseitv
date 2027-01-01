// A sala cheia (R6, variação A, Dez de dez). Quem está aqui está na fila e entra sozinho.
import { achar, ic, MARCA, montar } from './pecas';

// `parar` só vem quando a tela desta pessoa ainda está sendo capturada.
export function cheia(raiz: HTMLElement, semFila = false, parar?: () => void): HTMLElement {
  const espera = semFila ? 'Tente de novo daqui a pouco.' : 'Assim que alguém sair, você entra sozinho.';
  const capturando = parar
    ? `<p>Sua tela ainda está sendo capturada</p><button type="button" class="bt forte">${ic('parar')}<span>Parar</span></button>`
    : '';
  const tela = montar(
    raiz,
    'G CH1',
    `<i class="figs fundo"></i><div class="topo">${MARCA}</div>
    <div class="centro"><b class="placar">10/10</b><h1>Sala cheia</h1><p>${espera}</p>${capturando}</div>`,
  );
  if (parar) achar(tela, 'button').addEventListener('click', parar);
  return tela;
}
