import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

interface No {
  port: { onmessage: ((e: { data: unknown }) => void) | null };
  process(entradas: unknown, saidas: Float32Array[][]): boolean;
}

let Fila: new () => No;

beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal(
    'AudioWorkletProcessor',
    class {
      port = { onmessage: null };
    },
  );
  vi.stubGlobal('registerProcessor', (nome: string, classe: new () => No) => {
    expect(nome).toBe('fila');
    Fila = classe;
  });
  await import('./fila.worklet');
});
afterEach(() => vi.unstubAllGlobals());

// Pedaço de PCM em que a amostra da esquerda é o número do quadro e a da direita, o negativo.
function pcm(de: number, quadros: number): ArrayBuffer {
  const amostras = new Int16Array(quadros * 2);
  for (let i = 0; i < quadros; i++) {
    amostras[i * 2] = de + i;
    amostras[i * 2 + 1] = -(de + i);
  }
  return amostras.buffer;
}

function montar() {
  const no = new Fila();
  const chegar = (data: unknown) => no.port.onmessage?.({ data });
  // Um bloco do Chrome: 128 quadros. Devolve os números tocados.
  const tocar = () => {
    const esquerda = new Float32Array(128);
    const direita = new Float32Array(128);
    expect(no.process([], [[esquerda, direita]])).toBe(true);
    expect([...direita]).toEqual([...esquerda].map((v) => (v === 0 ? 0 : -v)));
    return [...esquerda].map((v) => Math.round(v * 32768));
  };
  return { chegar, tocar };
}

const faixa = (de: number, quantos: number) => Array.from({ length: quantos }, (_, i) => de + i);

describe('a fila de som', () => {
  test('só começa com 50 ms guardados, e toca na ordem', () => {
    const { chegar, tocar } = montar();
    chegar(pcm(1, 2000));
    expect(tocar()).toEqual(Array(128).fill(0));
    chegar(pcm(2001, 400));
    expect(tocar()).toEqual(faixa(1, 128));
    expect(tocar()).toEqual(faixa(129, 128));
  });

  test('acumulou mais de 200 ms: descarta o mais velho até sobrar 50 ms', () => {
    const { chegar, tocar } = montar();
    chegar(pcm(1, 5000));
    chegar(pcm(5001, 5000)); // 10000 quadros: sobram os últimos 2400
    expect(tocar()).toEqual(faixa(7601, 128));
  });

  test('esvaziou: silêncio, e junta 50 ms de novo antes de voltar', () => {
    const { chegar, tocar } = montar();
    chegar(pcm(1, 2400));
    for (let i = 0; i < 18; i++) tocar();
    expect(tocar()).toEqual([...faixa(2305, 96), ...Array(32).fill(0)]);
    chegar(pcm(1, 2000));
    expect(tocar()).toEqual(Array(128).fill(0));
  });

  test('o que não é um pedaço de PCM inteiro é ignorado', () => {
    const { chegar, tocar } = montar();
    for (const lixo of ['som', null, new ArrayBuffer(0), new ArrayBuffer(9601)]) chegar(lixo);
    chegar(pcm(1, 2400));
    expect(tocar()).toEqual(faixa(1, 128));
  });
});
