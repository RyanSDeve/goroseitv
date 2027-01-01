import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CORES, ehJogo, FAIXA, fonteFalsa, type Jogo } from './fonte-falsa';

const retangulos: { cor: string; x: number; y: number; largura: number; altura: number }[] = [];
let paradas = 0;
let fps: number | undefined;
let tela: { width: number; height: number };
const tons: number[] = [];
let volume = 0;
let fechados = 0;

class Som {
  destination = {};
  resume = () => Promise.resolve();
  close = () => {
    fechados++;
    return Promise.resolve();
  };
  createOscillator() {
    const frequency = { value: 0 };
    return { frequency, connect: () => {}, start: () => tons.push(frequency.value) };
  }
  createGain() {
    const gain = { value: 1 };
    return { gain, connect: () => { volume = gain.value; } };
  }
  createMediaStreamDestination() {
    return { stream: { getAudioTracks: () => [{ stop: () => paradas++, tom: true }] } };
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  retangulos.length = 0;
  paradas = 0;
  tons.length = 0;
  volume = 0;
  fechados = 0;
  vi.stubGlobal('AudioContext', Som);
  const pincel = {
    fillStyle: '',
    font: '',
    fillText: () => {},
    fillRect(x: number, y: number, largura: number, altura: number) {
      retangulos.push({ cor: this.fillStyle, x, y, largura, altura });
    },
  };
  vi.stubGlobal('document', {
    createElement: () => {
      tela = {
        width: 0,
        height: 0,
        getContext: () => pincel,
        captureStream: (pedido: number) => {
          fps = pedido;
          const faixas: { stop: () => void }[] = [{ stop: () => paradas++ }];
          return { getTracks: () => faixas, addTrack: (t: { stop: () => void }) => faixas.push(t) };
        },
      } as never;
      return tela;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('a fonte falsa do demo', () => {
  test('um canvas de 1280x720 a 30 quadros por segundo', async () => {
    await fonteFalsa('moba').iniciar();
    expect([tela.width, tela.height, fps]).toEqual([1280, 720, 30]);
  });

  test.each(Object.keys(CORES) as Jogo[])('%s tem a sua faixa de cor, por cima de tudo', async (jogo) => {
    await fonteFalsa(jogo).iniciar();
    expect(retangulos.filter((r) => r.y === 0).at(-1)).toEqual({
      cor: CORES[jogo],
      x: 0,
      y: 0,
      largura: 1280,
      altura: 720 * FAIXA,
    });
  });

  test('as cores são diferentes e só os quatro jogos existem', () => {
    expect(new Set(Object.values(CORES)).size).toBe(4);
    expect(['moba', 'tiro', 'corrida', 'fazenda'].every(ehJogo)).toBe(true);
    expect([null, '', 'toString'].some(ehJogo)).toBe(false);
  });

  test('cada jogo tem um tom próprio, baixo, junto da imagem', async () => {
    for (const jogo of Object.keys(CORES) as Jogo[]) {
      const midia = await fonteFalsa(jogo).iniciar();
      expect(midia.getTracks()).toHaveLength(2);
    }
    expect(new Set(tons).size).toBe(4);
    expect(volume).toBeLessThanOrEqual(0.1);
  });

  test('a imagem se mexe, e parar encerra o desenho e a faixa', async () => {
    const fonte = fonteFalsa('tiro');
    await fonte.iniciar();
    const primeiro = JSON.stringify(retangulos.splice(0));
    vi.advanceTimersByTime(40);
    expect(retangulos.length).toBeGreaterThan(0);
    expect(JSON.stringify(retangulos)).not.toBe(primeiro);

    fonte.parar();
    retangulos.length = 0;
    vi.advanceTimersByTime(1000);
    expect(retangulos).toEqual([]);
    expect(paradas).toBe(2); // a imagem e o som
    expect(fechados).toBe(1);
  });
});
