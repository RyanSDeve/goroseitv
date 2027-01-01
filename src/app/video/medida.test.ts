import { describe, expect, test } from 'vitest';
import { type Anterior, medirEnvio } from './medida';

const M = 1_000_000;

interface Numeros {
  bytes?: number;
  disponivel?: number;
  motivo?: string;
  perda?: number;
  volta?: number; // segundos
}

const relatorio = ({ bytes, disponivel, motivo, perda, volta }: Numeros) =>
  new Map<string, object>([
    ['s', { type: 'outbound-rtp', kind: 'audio', bytesSent: 999_999_999 }],
    ['v', { type: 'outbound-rtp', kind: 'video', bytesSent: bytes, qualityLimitationReason: motivo }],
    ['r', { type: 'remote-inbound-rtp', kind: 'video', fractionLost: perda, roundTripTime: 0.5 }],
    ['t', { type: 'transport', selectedCandidatePairId: 'p' }],
    ['velho', { type: 'candidate-pair', availableOutgoingBitrate: 1, currentRoundTripTime: 9 }],
    ['p', { type: 'candidate-pair', availableOutgoingBitrate: disponivel, currentRoundTripTime: volta }],
  ]) as unknown as RTCStatsReport;

// Uma leitura a cada 2 s, como o transmissor faz.
function leitor() {
  let anterior: Anterior | undefined;
  let agora = 0;
  return (numeros: Numeros) => {
    agora += 2000;
    const r = medirEnvio('ana', relatorio(numeros), anterior, agora);
    anterior = r.anterior;
    return r.medida;
  };
}

describe('medir um envio', () => {
  test('bits por segundo desde a leitura anterior, perda e ida e volta em ms', () => {
    const ler = leitor();
    expect(ler({ bytes: 1000 }).enviado).toBeUndefined();
    expect(ler({ bytes: 1000 + 3 * M, perda: 0.02, volta: 0.04 })).toMatchObject({
      id: 'ana',
      enviado: 12 * M,
      perda: 0.02,
      volta: 40,
    });
  });

  test('sem o par selecionado, vale o par nomeado que deu certo; sem ida e volta nele, a do outro lado', () => {
    const r = medirEnvio(
      'ana',
      new Map<string, object>([
        ['r', { type: 'remote-inbound-rtp', kind: 'video', roundTripTime: 0.1 }],
        ['x', { type: 'candidate-pair', nominated: false, state: 'succeeded', currentRoundTripTime: 9 }],
        ['p', { type: 'candidate-pair', nominated: true, state: 'succeeded' }],
      ]) as unknown as RTCStatsReport,
      undefined,
      0,
    );
    expect(r.medida).toEqual({ id: 'ana', volta: 100 });
  });

  test('a estimativa que ainda sobe no começo não é contada', () => {
    const ler = leitor();
    const lidos = [4, 6, 8, 10, 12, 12].map((n) => ler({ disponivel: n * M, motivo: 'bandwidth' }).disponivel);
    expect(lidos).toEqual([undefined, undefined, undefined, undefined, undefined, 12 * M]);
  });

  test('parada depois de 6 s, passa a contar, e continua contando mesmo se subir de novo', () => {
    const ler = leitor();
    const lidos = [4, 4, 4, 4, 3, 5].map((n) => ler({ disponivel: n * M, motivo: 'bandwidth' }).disponivel);
    expect(lidos).toEqual([undefined, undefined, undefined, 4 * M, 3 * M, 5 * M]);
  });

  test('depois de 20 s conta mesmo que não tenha parado de subir', () => {
    const ler = leitor();
    const lidos = Array.from({ length: 11 }, (_, i) => ler({ disponivel: (i + 1) * M, motivo: 'bandwidth' }).disponivel);
    expect(lidos.slice(0, 10)).toEqual(Array(10).fill(undefined));
    expect(lidos[10]).toBe(11 * M);
  });

  test('só conta quando o navegador diz que é a internet que segura a imagem', () => {
    const ler = leitor();
    for (let i = 0; i < 5; i++) ler({ disponivel: 2 * M, motivo: 'bandwidth' });
    expect(ler({ disponivel: 2 * M, motivo: 'none' }).disponivel).toBeUndefined();
    expect(ler({ disponivel: 2 * M, motivo: 'cpu' }).disponivel).toBeUndefined();
    expect(ler({ disponivel: 2 * M, motivo: 'bandwidth' }).disponivel).toBe(2 * M);
    // Navegador que não informa o motivo: vale a estimativa.
    expect(ler({ disponivel: 2 * M }).disponivel).toBe(2 * M);
  });
});
