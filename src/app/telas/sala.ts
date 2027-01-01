// Qual tela a sala mostra agora. Só redesenha quando a situação ou a largura mudam.
import type { Eu } from './apelido';
import { cheia } from './cheia';
import { avisar, celular } from './pecas';
import { abrindo, vazia } from './vazia';

export type Situacao = 'abrindo' | 'vazia' | 'cheia' | 'sem-fila';

const TELAS: Record<Situacao, (raiz: HTMLElement, eu: Eu) => HTMLElement> = {
  abrindo,
  vazia,
  cheia: (raiz) => cheia(raiz),
  'sem-fila': (raiz) => cheia(raiz, true),
};

export function telaDaSala(raiz: HTMLElement, eu: Eu) {
  let situacao: Situacao = 'abrindo';
  let aviso: string | null = null;
  let tela = TELAS[situacao](raiz, eu);

  const desenhar = () => {
    tela = TELAS[situacao](raiz, eu);
    avisar(tela, aviso);
  };
  celular.addEventListener('change', desenhar);

  return {
    mostrar(nova: Situacao) {
      if (nova === situacao) return;
      situacao = nova;
      desenhar();
    },
    aviso(texto: string | null) {
      aviso = texto;
      avisar(tela, aviso);
    },
    // Na fila, a queda volta para o começo: a faixa não faz parte da tela de sala cheia.
    cair(texto: string) {
      if (situacao !== 'vazia') this.mostrar('abrindo');
      this.aviso(texto);
    },
  };
}
