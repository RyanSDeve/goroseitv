// Qual tela a sala mostra agora. A de quem está no ar fica de pé e se atualiza; as outras são redesenhadas.
import type { Qualidade } from '../../regras/qualidade';
import { guardarQualidade, lerQualidadeSalva } from '../qualidade-salva';
import { aparelhoDoNavegador } from '../rede/aparelho';
import type { Video } from '../video/video';
import type { Eu } from './apelido';
import { assistir } from './assistir';
import { cheia } from './cheia';
import { saiu } from './noar';
import { avisar, celular, toast } from './pecas';
import { abrindo, vazia } from './vazia';
import { antes, jaViu, marcarVisto } from './antes';
import { type Fonte, telaDoNavegador } from '../video/fonte';

// `dentro`: a sala respondeu e há lugar.
export type Lugar = 'abrindo' | 'dentro' | 'cheia' | 'sem-fila';
type Nome = Exclude<Lugar, 'dentro'> | 'vazia' | 'assistir' | 'antes' | 'saiu';

export function telaDaSala(
  raiz: HTMLElement,
  eu: Eu,
  video: Video,
  plateia: () => readonly string[],
  fonte: (qualidade: Qualidade) => Fonte = telaDoNavegador,
) {
  let qualidade = lerQualidadeSalva();
  video.qualidade(qualidade);

  let lugar: Lugar = 'abrindo';
  let aviso: string | null = null;
  let nome: Nome | null = null;
  let tela: HTMLElement;
  let noAr: ReturnType<typeof assistir> | null = null;
  let soltar: (() => void) | undefined; // o que a tela atual deixou ligado fora dela

  let cobrindo: 'antes' | 'saiu' | null = null; // uma tela por cima da sala
  let estavaNoAr = false;
  let comParar = false; // a sala cheia de quem ainda captura

  function cobrir(com: typeof cobrindo): void {
    cobrindo = com;
    video.tampar(com !== null);
    desenhar();
  }

  // Chamada direto do clique, sem nada antes: fora dele o navegador recusa a janela.
  function capturar(): void {
    video
      .transmitir(fonte(qualidade))
      .catch(() => toast('Não consegui capturar a tela', true))
      .finally(() => cobrir(null));
  }

  // No celular não há como transmitir: nem o botão existe (RN-17).
  const pedirTransmissao =
    aparelhoDoNavegador() === 'pc' ? () => (jaViu() ? capturar() : cobrir('antes')) : undefined;

  function escolherQualidade(nova: Qualidade): void {
    qualidade = nova;
    guardarQualidade(nova);
    video.qualidade(nova);
    desenhar();
  }

  function montarTela(qual: Nome): void {
    soltar?.();
    soltar = undefined;
    noAr = null;
    if (qual === 'assistir') {
      const { ver, junto, tirar, tentarDeNovo, parar, maior, trocarSom: som } = video;
      noAr = assistir(raiz, eu, { ver, junto, tirar, tentarDeNovo, parar, maior, som, qualidade: escolherQualidade, transmitir: pedirTransmissao });
      tela = noAr.tela;
      soltar = noAr.soltar;
    } else if (qual === 'vazia') tela = vazia(raiz, eu, pedirTransmissao);
    else if (qual === 'saiu') tela = saiu(raiz, eu, { aoVoltar: () => cobrir(null), aoTransmitir: capturar });
    else if (qual === 'antes') {
      ({ tela, soltar } = antes(raiz, {
        aoCancelar: () => cobrir(null),
        aoEscolher: () => {
          marcarVisto();
          capturar();
        },
      }));
    }
    else if (qual === 'abrindo') tela = abrindo(raiz);
    else tela = cheia(raiz, qual === 'sem-fila', comParar ? video.parar : undefined);
  }

  function desenhar(refazer = false): void {
    const transmitindo = video.transmitindo();
    // Saiu do ar, pelo Parar ou pelo navegador.
    if (estavaNoAr && !transmitindo) {
      estavaNoAr = false;
      if (lugar === 'dentro') {
        cobrir('saiu');
        return;
      }
    }
    estavaNoAr = transmitindo;
    const temImagem = transmitindo || video.transmissoes().length > 0;
    const qual = lugar !== 'dentro' ? lugar : (cobrindo ?? (temImagem ? 'assistir' : 'vazia'));
    const parar = transmitindo && (qual === 'cheia' || qual === 'sem-fila');
    if (qual !== nome || parar !== comParar || (refazer && !noAr)) {
      comParar = parar;
      montarTela(qual);
    }
    nome = qual;
    noAr?.desenhar({
      transmissoes: video.transmissoes(),
      vistas: video.vistas(),
      ouvido: video.ouvido(),
      semOuvir: video.telaInteiraComSom(),
      // Sem nenhum outro vídeo, a própria tela é o que há para ver.
      noAr: transmitindo
        ? { midia: video.minha(), plateia: plateia(), grande: video.grande() || video.vistas().length === 0, fraca: video.fraca(), qualidade }
        : null,
    });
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
