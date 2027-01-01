// Qual tela a sala mostra agora. A de quem está no ar fica de pé e se atualiza; as outras são redesenhadas.
import type { Video } from '../video/video';
import type { Eu } from './apelido';
import { assistir } from './assistir';
import { cheia } from './cheia';
import { avisar, celular } from './pecas';
import { abrindo, vazia } from './vazia';

// `dentro`: a sala respondeu e há lugar.
export type Lugar = 'abrindo' | 'dentro' | 'cheia' | 'sem-fila';
type Nome = Exclude<Lugar, 'dentro'> | 'vazia' | 'assistir';

export function telaDaSala(raiz: HTMLElement, eu: Eu, video: Video) {
  let lugar: Lugar = 'abrindo';
  let aviso: string | null = null;
  let nome: Nome | null = null;
  let tela: HTMLElement;
  let noAr: ReturnType<typeof assistir> | null = null;

  function montarTela(qual: Nome): void {
    noAr?.soltar();
    noAr = null;
    if (qual === 'assistir') {
      const { ver, junto, tirar, tentarDeNovo } = video;
      noAr = assistir(raiz, eu, { ver, junto, tirar, tentarDeNovo });
      tela = noAr.tela;
    } else if (qual === 'vazia') tela = vazia(raiz, eu);
    else if (qual === 'abrindo') tela = abrindo(raiz);
    else tela = cheia(raiz, qual === 'sem-fila');
  }

  function desenhar(refazer = false): void {
    const qual = lugar !== 'dentro' ? lugar : video.transmissoes().length ? 'assistir' : 'vazia';
    if (qual !== nome || (refazer && !noAr)) montarTela(qual);
    nome = qual;
    noAr?.desenhar({ transmissoes: video.transmissoes(), vistas: video.vistas() });
    avisar(tela, aviso);
  }

  celular.addEventListener('change', () => desenhar(true));
  desenhar();

  return {
    atualizar: () => desenhar(),
    mostrar(novo: Lugar) {
      lugar = novo;
      desenhar();
    },
    aviso(texto: string | null) {
      aviso = texto;
      avisar(tela, aviso);
    },
    // Na fila, a queda volta para o começo: a faixa não faz parte da tela de sala cheia.
    // Dentro da sala a tela fica: o vídeo direto continua.
    cair(texto: string) {
      if (lugar !== 'dentro') lugar = 'abrindo';
      aviso = texto;
      desenhar();
    },
  };
}
