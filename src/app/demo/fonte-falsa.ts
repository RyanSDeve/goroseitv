// Um jogo inventado, desenhado num canvas, no lugar da tela. A faixa de cor no alto diz de quem é a imagem.
import type { Fonte } from '../video/fonte';

export const CORES = { moba: '#d6209a', tiro: '#14a83c', corrida: '#1f5fe0', fazenda: '#e89a00' } as const;
export type Jogo = keyof typeof CORES;

// Um tom por jogo, baixo: a prova sabe de quem é o som.
const TONS = { moba: 440, tiro: 660, corrida: 880, fazenda: 1100 } as const;
const VOLUME = 0.05;

function tom(jogo: Jogo) {
  const contexto = new AudioContext();
  const oscilador = contexto.createOscillator();
  oscilador.frequency.value = TONS[jogo];
  const ganho = contexto.createGain();
  ganho.gain.value = VOLUME;
  const destino = contexto.createMediaStreamDestination();
  oscilador.connect(ganho);
  ganho.connect(destino);
  oscilador.start();
  contexto.resume().catch(() => {});
  return { contexto, faixas: destino.stream.getAudioTracks() };
}

export const ehJogo = (nome: string | null): nome is Jogo => nome !== null && Object.hasOwn(CORES, nome);

export const FAIXA = 0.12; // parte da altura que a faixa ocupa
const LARGURA = 1280;
const ALTURA = 720;
const FPS = 30;

// Muita coisa pequena em movimento: com pouca banda o codificador precisa escolher o que perder.
function desenhar(pincel: CanvasRenderingContext2D, jogo: Jogo, quadro: number): void {
  pincel.fillStyle = '#101418';
  pincel.fillRect(0, 0, LARGURA, ALTURA);
  for (let i = 0; i < 220; i++) {
    const x = (i * 193 + quadro * (3 + (i % 7))) % LARGURA;
    const y = (i * 97 + quadro * (1 + (i % 5))) % ALTURA;
    pincel.fillStyle = `hsl(${(i * 37 + quadro) % 360} 70% ${30 + (i % 4) * 10}%)`;
    pincel.fillRect(x, y, 14 + (i % 6) * 9, 10 + (i % 5) * 7);
  }
  pincel.fillStyle = CORES[jogo];
  pincel.fillRect(0, 0, LARGURA, ALTURA * FAIXA);
  pincel.fillStyle = '#fff';
  pincel.font = 'bold 40px sans-serif';
  pincel.fillText(`${jogo} ${quadro}`, 24, 58);
}

export function fonteFalsa(jogo: Jogo): Fonte {
  let midia: MediaStream | null = null;
  let relogio: ReturnType<typeof setInterval> | undefined;
  let contexto: AudioContext | null = null;
  const parar = () => {
    clearInterval(relogio);
    contexto?.close().catch(() => {});
    contexto = null;
    for (const faixa of midia?.getTracks() ?? []) faixa.stop();
    midia = null;
  };
  return {
    async iniciar() {
      parar();
      const tela = document.createElement('canvas');
      tela.width = LARGURA;
      tela.height = ALTURA;
      const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
      let quadro = 0;
      desenhar(pincel, jogo, quadro);
      midia = tela.captureStream(FPS);
      const som = tom(jogo);
      contexto = som.contexto;
      for (const faixa of som.faixas) midia.addTrack(faixa);
      relogio = setInterval(() => desenhar(pincel, jogo, ++quadro), 1000 / FPS);
      return midia;
    },
    parar,
  };
}
