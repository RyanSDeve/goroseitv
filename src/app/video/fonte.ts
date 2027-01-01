// De onde vem o vídeo de quem transmite. O modo LoL (RN-21) será outra `Fonte`.
export interface Fonte {
  iniciar(): Promise<MediaStream>;
  parar(): void;
}

// A janela ou tela escolhida no navegador, sem som nesta fase (RN-06).
export function telaDoNavegador(): Fonte {
  let midia: MediaStream | null = null;
  return {
    async iniciar() {
      // Nada antes desta chamada: fora do clique o navegador a recusa.
      midia = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920, max: 1920 },
          height: { ideal: 1080, max: 1080 },
          frameRate: { ideal: 60, max: 60 },
        },
        audio: false,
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
