import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import cabecalhos from '../../../publico/_headers?raw';
import { comPermissao, criarAjudante, criarSaida, type Estado, lerDoAjudante, PORTA, type Soquete } from './ajudante';

class Falso implements Soquete {
  static todos: Falso[] = [];
  readyState = 0;
  binaryType: BinaryType = 'blob';
  enviadas: string[] = [];
  fechado = false;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;

  constructor() {
    Falso.todos.push(this);
  }
  send(texto: string) {
    this.enviadas.push(texto);
  }
  close() {
    this.fechado = true;
    this.readyState = 3;
  }
  abrir() {
    this.readyState = 1;
    this.onopen?.();
  }
  cair() {
    this.readyState = 3;
    this.onclose?.();
  }
  chegar(data: unknown) {
    this.onmessage?.({
      data: typeof data === 'string' || data instanceof ArrayBuffer || data === null ? data : JSON.stringify(data),
    });
  }
}

const ultimo = () => Falso.todos.at(-1) as Falso;
const OLA = { tipo: 'ola', versao: 1 };
const LIGADO = { tipo: 'som', estado: 'ligado' };

function montar(permitido = true) {
  const estados: Estado[] = [];
  const sons: ArrayBuffer[] = [];
  const ajudante = criarAjudante({
    abrir: () => new Falso(),
    permitido: () => Promise.resolve(permitido),
    aoMudar: (estado) => estados.push(estado),
    aoSom: (pcm) => sons.push(pcm),
  });
  return { ajudante, estados, sons };
}

function comSom() {
  const tudo = montar();
  tudo.ajudante.pedir('som tela');
  ultimo().abrir();
  ultimo().chegar(OLA);
  ultimo().chegar(LIGADO);
  return tudo;
}

beforeEach(() => {
  Falso.todos = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('o que chega do ajudante', () => {
  test('as três mensagens que valem', () => {
    for (const m of [OLA, LIGADO, { tipo: 'som', estado: 'recusado' }, { tipo: 'janela', minimizada: true }]) {
      expect(lerDoAjudante(JSON.stringify(m))).toEqual(m);
    }
  });

  test.each([
    'não é JSON',
    'null',
    '[]',
    '"ola"',
    '{"tipo":"ola"}',
    '{"tipo":"ola","versao":0}',
    '{"tipo":"ola","versao":1.5}',
    '{"tipo":"ola","versao":"1"}',
    '{"tipo":"som","estado":"alto"}',
    '{"tipo":"janela","minimizada":"false"}',
    '{"tipo":"inventada"}',
    `{"tipo":"ola","versao":1,"x":"${'a'.repeat(2000)}"}`,
  ])('recusa %s', (texto) => {
    expect(lerDoAjudante(texto)).toBeNull();
  });

  test('campo a mais não passa adiante', () => {
    expect(lerDoAjudante('{"tipo":"ola","versao":1,"comando":"x"}')).toEqual(OLA);
  });
});

describe('a ligação com o ajudante', () => {
  test('sem a permissão já dada, não procura: quem só assiste não vê pedido estranho', async () => {
    const { ajudante } = montar(false);
    await ajudante.procurar();
    expect(Falso.todos).toHaveLength(0);
  });

  test('com a permissão, liga em silêncio e não pede som sozinho', async () => {
    const { ajudante } = montar();
    await ajudante.procurar();
    ultimo().abrir();
    ultimo().chegar(OLA);
    expect(ultimo().binaryType).toBe('arraybuffer');
    expect(ultimo().enviadas).toEqual([]);
    expect(ajudante.estado()).toMatchObject({ ligado: true, versao: 1, som: 'parado' });
  });

  test('pedir o som espera o olá e manda o texto exato; o som só vale depois do ligado', () => {
    const { ajudante, sons } = montar();
    ajudante.pedir('som janela 123');
    ultimo().abrir();
    ultimo().chegar(LIGADO); // antes do olá não vale
    ultimo().chegar(new ArrayBuffer(4));
    expect(ultimo().enviadas).toEqual([]);
    ultimo().chegar(OLA);
    expect(ultimo().enviadas).toEqual(['som janela 123']);
    ultimo().chegar(new ArrayBuffer(4));
    expect(sons).toEqual([]);
    ultimo().chegar(LIGADO);
    ultimo().chegar(new ArrayBuffer(3840));
    expect(sons.map((s) => s.byteLength)).toEqual([3840]);
    expect(ajudante.estado().som).toBe('ligado');
  });

  test('pedaço de som vazio, quebrado, gigante ou de outro tipo é jogado fora', () => {
    const { sons } = comSom();
    for (const lixo of [new ArrayBuffer(0), new ArrayBuffer(6), new ArrayBuffer(65_540), null]) ultimo().chegar(lixo);
    expect(sons).toEqual([]);
  });

  test('trocar de janela só volta a tocar quando o ajudante confirmar', () => {
    const { ajudante, sons } = comSom();
    ajudante.pedir('som janela 9');
    expect(ajudante.estado().som).toBe('parado');
    ultimo().chegar(new ArrayBuffer(4));
    expect(sons).toEqual([]);
    expect(ultimo().enviadas.at(-1)).toBe('som janela 9');
    expect(Falso.todos).toHaveLength(1);
  });

  test('recusado e janela minimizada chegam a quem ouve', () => {
    const { estados } = comSom();
    ultimo().chegar({ tipo: 'janela', minimizada: true });
    expect(estados.at(-1)).toMatchObject({ som: 'ligado', minimizada: true });
    ultimo().chegar({ tipo: 'som', estado: 'recusado' });
    expect(estados.at(-1)).toMatchObject({ som: 'recusado' });
  });

  test('sumiu no meio: vira sem som, e volta pedindo o mesmo em 1, 2, 4, 8 e 10 s', () => {
    const { ajudante, estados } = comSom();
    ultimo().cair();
    expect(estados.at(-1)).toEqual({ ligado: false, som: 'parado' });
    for (const [i, espera] of [1, 2, 4, 8, 10, 10].entries()) {
      vi.advanceTimersByTime(espera * 1000 - 1);
      expect(Falso.todos).toHaveLength(i + 1);
      vi.advanceTimersByTime(1);
      expect(Falso.todos).toHaveLength(i + 2);
      ultimo().cair();
    }
    vi.advanceTimersByTime(10_000);
    ultimo().abrir();
    ultimo().chegar(OLA);
    expect(ultimo().enviadas).toEqual(['som tela']);
    expect(ajudante.estado().ligado).toBe(true);
  });

  test('quem não responde o olá em 3 s é solto', () => {
    const { ajudante } = montar();
    ajudante.pedir('som tela');
    ultimo().abrir();
    vi.advanceTimersByTime(3000);
    expect(Falso.todos[0]?.fechado).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(Falso.todos).toHaveLength(2);
  });

  test('parar manda parar, fecha e não volta', () => {
    const { ajudante, estados } = comSom();
    ajudante.parar();
    expect(ultimo().enviadas.at(-1)).toBe('parar');
    expect(ultimo().fechado).toBe(true);
    expect(estados.at(-1)).toEqual({ ligado: false, som: 'parado' });
    ultimo().cair();
    vi.advanceTimersByTime(60_000);
    expect(Falso.todos).toHaveLength(1);
  });

  test('a ligação velha não mexe em nada', () => {
    const { ajudante, sons } = comSom();
    const velha = ultimo();
    ajudante.parar();
    ajudante.pedir('som tela');
    velha.chegar(OLA);
    velha.chegar(new ArrayBuffer(4));
    velha.cair();
    expect(sons).toEqual([]);
    expect(ajudante.estado().ligado).toBe(false);
    vi.advanceTimersByTime(1000);
    expect(Falso.todos).toHaveLength(2);
  });

  test('sem nada pedido, a queda não insiste', async () => {
    const { ajudante } = montar();
    await ajudante.procurar();
    ultimo().cair();
    vi.advanceTimersByTime(60_000);
    expect(Falso.todos).toHaveLength(1);
  });

  test('a permissão vale só quando o navegador diz que foi dada', async () => {
    const com = (state: string) => ({ query: () => Promise.resolve({ state }) }) as unknown as Permissions;
    expect(await comPermissao(com('granted'))).toBe(true);
    expect(await comPermissao(com('prompt'))).toBe(false);
    expect(await comPermissao(com('denied'))).toBe(false);
    const semNome = { query: () => Promise.reject(new TypeError('nome desconhecido')) } as unknown as Permissions;
    expect(await comPermissao(semNome)).toBe(false);
  });

  test('a política do site libera essa porta e mais nada de fora', () => {
    expect(PORTA).toBe(47613);
    expect(/connect-src ([^;]*);/.exec(cabecalhos)?.[1]).toBe("'self' ws://127.0.0.1:47613");
  });
});

describe('o som vira uma faixa', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('carrega a fila, liga na saída, entrega o PCM e fecha tudo', async () => {
    const parar = vi.fn();
    const faixa = { stop: parar };
    const destino = { stream: { getAudioTracks: () => [faixa] } };
    const mandados: unknown[] = [];
    let ligado: unknown;
    let pedido: unknown;
    vi.stubGlobal(
      'AudioWorkletNode',
      class {
        port = { postMessage: (dado: unknown, juntos: unknown[]) => mandados.push([dado, juntos]) };
        constructor(_: unknown, nome: string, opcoes: unknown) {
          pedido = [nome, opcoes];
        }
        connect(onde: unknown) {
          ligado = onde;
        }
      },
    );
    const contexto = {
      audioWorklet: { addModule: vi.fn(() => Promise.resolve()) },
      createMediaStreamDestination: () => destino,
      resume: vi.fn(() => Promise.resolve()),
      close: vi.fn(() => Promise.resolve()),
    };
    const saida = await criarSaida(contexto as unknown as AudioContext);
    expect(contexto.audioWorklet.addModule).toHaveBeenCalledWith(expect.stringContaining('fila.worklet'));
    expect(pedido).toEqual(['fila', { numberOfInputs: 0, outputChannelCount: [2] }]);
    expect(ligado).toBe(destino);
    expect(contexto.resume).toHaveBeenCalled();
    expect(saida.faixa).toBe(faixa);
    const pcm = new ArrayBuffer(4);
    saida.tocar(pcm);
    expect(mandados).toEqual([[pcm, [pcm]]]);
    saida.fechar();
    expect(parar).toHaveBeenCalled();
    expect(contexto.close).toHaveBeenCalled();
  });
});
