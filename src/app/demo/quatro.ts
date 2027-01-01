// Quatro pessoas de verdade na sala local, cada uma num quadro desta página. Só existe no build demo.
import './quatro.css';
import type { Jogo } from './fonte-falsa';

const PESSOAS: readonly (readonly [string, Jogo])[] = [
  ['Kaio', 'moba'],
  ['Nina', 'tiro'],
  ['Leo', 'corrida'],
  ['Bia', 'fazenda'],
];

function botao(texto: string, aoClicar: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = texto;
  b.addEventListener('click', aoClicar);
  return b;
}

function quadro(nome: string, jogo: Jogo): HTMLElement {
  const endereco = `/?pessoa=${encodeURIComponent(nome)}&falso=${jogo}`;
  const caixa = document.createElement('section');
  caixa.dataset.pessoa = nome;
  const site = document.createElement('iframe');
  site.title = nome;
  site.allow = 'fullscreen; clipboard-write';
  site.src = endereco;
  let escondida = false;

  // O navegador não esconde um quadro sozinho: o estado é trocado lá dentro e o aviso é o de sempre.
  function esconder(sim: boolean): void {
    escondida = sim;
    trocar.textContent = sim ? 'Mostrar' : 'Esconder';
    const dentro = site.contentDocument;
    if (!dentro) return;
    Object.defineProperty(dentro, 'visibilityState', { configurable: true, get: () => (sim ? 'hidden' : 'visible') });
    dentro.dispatchEvent(new Event('visibilitychange'));
  }

  function aberta(sim: boolean): void {
    escondida = false;
    trocar.textContent = 'Esconder';
    fechar.disabled = trocar.disabled = !sim;
    reabrir.disabled = sim;
    // Sair da página é o que a aba fechada faz: a ligação cai e a pessoa some da sala.
    site.src = sim ? endereco : 'about:blank';
  }

  const fechar = botao('Fechar a aba', () => aberta(false));
  const trocar = botao('Esconder', () => esconder(!escondida));
  const reabrir = botao('Reabrir', () => aberta(true));
  reabrir.disabled = true;

  const topo = document.createElement('header');
  const quem = document.createElement('b');
  quem.textContent = nome;
  topo.append(quem, fechar, trocar, reabrir);
  caixa.append(topo, site);
  return caixa;
}

document.querySelector('main')?.append(...PESSOAS.map(([nome, jogo]) => quadro(nome, jogo)));
