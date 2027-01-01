// O apelido no canto (R16, variação A) e o balão que troca. A área do dono é da fase 3.
import { limparApelido } from '../../regras/apelido';
import { achar, cortarApelido, toast } from './pecas';

export interface Eu {
  apelido: string;
  aoTrocar: (novo: string) => void;
}

const traco = (largura: number, desenho: string) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${largura}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${desenho}"/></svg>`;
const LAPIS = traco(2, 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3');
const SETA = traco(2.5, 'M6 9l6 6 6-6');

const MENU = `<button type="button" class="bt item">${LAPIS}Trocar apelido</button>`;
const TROCA = `<form class="troca"><label><span>Seu apelido</span><input maxlength="256" autocomplete="off" spellcheck="false"></label><button type="submit" class="bt forte">Salvar</button></form>`;

// Põe o botão no canto da tela. Fecha com Esc ou clicando fora do balão.
export function botaoDeApelido(tela: HTMLElement, eu: Eu): void {
  const ancora = document.createElement('div');
  ancora.className = 'ancora';
  ancora.innerHTML = `<button type="button" class="bt eu" aria-expanded="false"><span></span>${SETA}</button>`;
  const botao = achar<HTMLButtonElement>(ancora, '.eu');
  const nome = achar(botao, 'span');
  const escrever = () => {
    nome.textContent = eu.apelido;
    nome.title = eu.apelido;
  };

  const fechar = () => {
    ancora.querySelector('.balao')?.remove();
    botao.setAttribute('aria-expanded', 'false');
  };
  const abrir = (dentro: string) => {
    fechar();
    const balao = document.createElement('div');
    balao.className = 'balao';
    balao.innerHTML = dentro;
    ancora.append(balao);
    botao.setAttribute('aria-expanded', 'true');
    return balao;
  };

  function trocar() {
    const balao = abrir(TROCA);
    const campo = achar<HTMLInputElement>(balao, 'input');
    campo.value = eu.apelido;
    campo.select();
    cortarApelido(campo);
    achar(balao, 'form').addEventListener('submit', (evento) => {
      evento.preventDefault();
      const novo = limparApelido(campo.value);
      if (!novo) {
        campo.focus();
        toast('Digite um apelido');
        return;
      }
      if (novo !== eu.apelido) {
        eu.apelido = novo;
        escrever();
        eu.aoTrocar(novo);
      }
      fechar();
      botao.focus();
    });
  }

  botao.addEventListener('click', () => {
    if (ancora.querySelector('.balao')) return fechar();
    achar(abrir(MENU), '.item').addEventListener('click', trocar);
  });
  tela.addEventListener('pointerdown', (evento) => {
    if (!ancora.contains(evento.target as Node)) fechar();
  });
  tela.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !ancora.querySelector('.balao')) return;
    fechar();
    botao.focus();
  });

  escrever();
  achar(tela, '.topo .dir').append(ancora);
}
