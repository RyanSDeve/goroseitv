import { PADRAO, type Qualidade } from '../../regras/qualidade';

const TAMANHOS = { '720p': [1280, 720], '1080p': [1920, 1080], original: null } as const;

export const tamanhoDe = ({ resolucao }: Qualidade): readonly [number, number] | null => TAMANHOS[resolucao];

// O que se pede à captura, ao escolher a janela e a cada troca (RN-15).
export function restricoes(qualidade: Qualidade): MediaTrackConstraints {
  const tamanho = tamanhoDe(qualidade);
  const ate = (valor: number) => ({ ideal: valor, max: valor });
  return {
    ...(tamanho && { width: ate(tamanho[0]), height: ate(tamanho[1]) }),
    frameRate: ate(qualidade.fps),
  };
}

// De onde vem o vídeo de quem transmite. O modo LoL (RN-21) será outra `Fonte`.
export interface Fonte {
  iniciar(): Promise<MediaStream>;
  parar(): void;
}

// A aba, janela ou tela escolhida no navegador. Som só de aba: o do computador levaria junto o Discord (RN-06).
export function telaDoNavegador(qualidade: Qualidade = PADRAO): Fonte {
  let midia: MediaStream | null = null;
  return {
    async iniciar() {
      // Nada antes desta chamada: fora do clique o navegador a recusa.
      midia = await navigator.mediaDevices.getDisplayMedia({
        video: restricoes(qualidade),
        // Sem tratamento de voz: é som de filme e de jogo.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'exclude',
        windowAudio: 'exclude',
        selfBrowserSurface: 'exclude',
      } as DisplayMediaStreamOptions);
      return midia;
    },
    parar() {
      for (const faixa of midia?.getTracks() ?? []) faixa.stop();
      midia = null;
    },
  };
}
