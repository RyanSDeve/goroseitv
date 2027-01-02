// Volume de 0 a 2 para um vídeo por vez. O elemento só vai até 1: acima disso o som sai por um ganho.
export function amplificador(criar: () => AudioContext = () => new AudioContext()) {
  let contexto: AudioContext | null = null;
  let ganho: GainNode;
  let ligado: { midia: MediaStream; fonte: MediaStreamAudioSourceNode } | null = null;

  function soltar(): void {
    ligado?.fonte.disconnect();
    ligado = null;
  }

  return {
    // O vídeo que não está sendo ouvido vem mudo: nada passa pelo ganho por causa dele.
    aplicar(video: HTMLVideoElement, volume: number): void {
      const midia = video.srcObject as MediaStream | null;
      if (volume <= 1 || video.muted || !midia?.getAudioTracks().length) {
        if (!video.muted) soltar();
        else if (ligado?.midia === midia) soltar();
        video.volume = Math.min(volume, 1);
        return;
      }
      if (!contexto) {
        contexto = criar();
        ganho = contexto.createGain();
        ganho.connect(contexto.destination);
      }
      // Sem um clique o navegador não toca: até lá, 100% pelo próprio vídeo.
      if (contexto.state !== 'running') {
        contexto.resume().catch(() => {});
        video.volume = 1;
        return;
      }
      if (ligado?.midia !== midia) {
        soltar();
        ligado = { midia, fonte: contexto.createMediaStreamSource(midia) };
        ligado.fonte.connect(ganho);
      }
      ganho.gain.value = volume;
      video.volume = 0;
    },
    fechar(): void {
      soltar();
      contexto?.close().catch(() => {});
      contexto = null;
    },
  };
}
