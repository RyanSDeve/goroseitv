import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Mensagem } from '../../regras/protocolo';
import { assentar, ConexaoDeTeste } from './conexao-de-teste';
import { aoEsconder, criarEspectador } from './espectador';

function montar() {
  const enviadas: Mensagem[] = [];
  const conexoes: ConexaoDeTeste[] = [];
  let sorteios = 0;
  const espectador = criarEspectador({
    enviar: (m) => enviadas.push(m),
    criarConexao: () => {
      const pc = new ConexaoDeTeste();
      conexoes.push(pc);
      return pc as unknown as RTCPeerConnection;
    },
    criarMidia: (trilha) => ({ trilha }) as unknown as MediaStream,
    sortear: () => `c${++sorteios}`,
  });
  const pedidos = () => enviadas.flatMap((m) => (m.tipo === 'assistir' ? [m.vendo.map((v) => `${v.id} ${v.conexao}`)] : []));
  const estados = () => espectador.vistas().map((v) => `${v.id} ${v.conexao} ${v.estado}`);
  return { espectador, enviadas, conexoes, pedidos, estados };
}

const oferta = { descricao: { type: 'offer' as const, sdp: 'oferta' } };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('quem assiste', () => {
  test('uma conexão por transmissão, e a lista inteira vai para a sala', () => {
    const { espectador, conexoes, pedidos, estados } = montar();
    espectador.pedir([]);
    expect(pedidos()).toEqual([]);
    espectador.pedir(['ana']);
    espectador.pedir(['ana', 'bia']);
    espectador.pedir(['ana', 'bia']);
    expect(pedidos()).toEqual([['ana c1'], ['ana c1', 'bia c2']]);
    expect(conexoes).toHaveLength(2);
    expect(estados()).toEqual(['ana c1 conectando', 'bia c2 conectando']);
  });

  test('responde a oferta, guardando o candidato que chegou antes', async () => {
    const { espectador, conexoes, enviadas } = montar();
    espectador.pedir(['ana']);
    espectador.sinal('ana', 'c1', { candidato: { candidate: 'cedo' } });
    espectador.sinal('ana', 'c1', oferta);
    await assentar();
    const [pc] = conexoes;
    expect(pc?.remoteDescription).toEqual({ type: 'offer', sdp: 'oferta' });
    expect(pc?.candidatos).toEqual(['cedo']);
    expect(enviadas.at(-1)).toEqual({
      tipo: 'sinal',
      para: 'ana',
      conexao: 'c1',
      dados: { descricao: { type: 'answer', sdp: 'resposta' } },
    });
    pc?.achar('meu');
    expect(enviadas.at(-1)).toMatchObject({ para: 'ana', conexao: 'c1', dados: { candidato: { candidate: 'meu' } } });
  });

  test('sinal de conexão antiga é ignorado', async () => {
    const { espectador, conexoes, enviadas } = montar();
    espectador.pedir(['ana']);
    espectador.sinal('ana', 'velha', oferta);
    espectador.sinal('bia', 'c1', oferta);
    await assentar();
    expect(conexoes[0]?.remoteDescription).toBeNull();
    expect(enviadas).toHaveLength(1);
  });

  test('o vídeo chega, e o primeiro quadro decodificado marca vendo', async () => {
    const { espectador, conexoes, estados } = montar();
    espectador.pedir(['ana']);
    conexoes[0]?.ontrack?.({ track: 'faixa' });
    expect(espectador.vistas()[0]?.midia).toEqual({ trilha: 'faixa' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(estados()).toEqual(['ana c1 conectando']);
    (conexoes[0] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(500);
    expect(estados()).toEqual(['ana c1 vendo']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(estados()).toEqual(['ana c1 vendo']);
    expect(conexoes).toHaveLength(1);
  });

  test('15 s sem quadro: tenta uma vez com conexão nova e depois desiste', async () => {
    const { espectador, conexoes, pedidos, estados } = montar();
    espectador.pedir(['ana', 'bia']);
    (conexoes[1] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(14_999);
    expect(conexoes).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(estados()).toEqual(['ana c3 conectando', 'bia c2 vendo']);
    expect(conexoes[0]?.connectionState).toBe('closed');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(estados()).toEqual(['ana c3 falhou', 'bia c2 vendo']);
    expect(conexoes[2]?.connectionState).toBe('closed');
    // Quem falhou sai do pedido: quem transmite para de enviar (RN-04).
    expect(pedidos().at(-1)).toEqual(['bia c2']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(conexoes).toHaveLength(3);

    espectador.tentarDeNovo('ana');
    expect(estados()).toEqual(['ana c4 conectando', 'bia c2 vendo']);
    expect(pedidos().at(-1)).toEqual(['ana c4', 'bia c2']);
  });

  test('conexão que falha tenta de novo na hora, e depois de ter visto ganha nova tentativa', async () => {
    const { espectador, conexoes, estados } = montar();
    espectador.pedir(['ana']);
    conexoes[0]?.mudar('failed');
    expect(estados()).toEqual(['ana c2 conectando']);
    (conexoes[1] as ConexaoDeTeste).quadros = 5;
    await vi.advanceTimersByTimeAsync(500);
    conexoes[1]?.mudar('failed');
    expect(estados()).toEqual(['ana c3 conectando']);
    conexoes[2]?.mudar('failed');
    expect(estados()).toEqual(['ana c3 falhou']);
  });

  test('tirar da tela fecha a conexão e o prazo dela', async () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.pedir([]);
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(pedidos().at(-1)).toEqual([]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(conexoes).toHaveLength(1);
    expect(espectador.vistas()).toEqual([]);
  });

  test('esquecer fecha tudo sem avisar, e o pedido seguinte vai de novo', () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.esquecer();
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(pedidos()).toEqual([['ana c1']]);
    espectador.pedir(['ana']);
    expect(pedidos()).toEqual([['ana c1'], ['ana c2']]);
  });
});

describe('a sala voltou', () => {
  test('o pedido vai de novo, mesmo igual, e nenhuma conexão é trocada', () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.reanunciar();
    expect(pedidos()).toEqual([['ana c1'], ['ana c1']]);
    expect(conexoes).toHaveLength(1);
    expect(conexoes[0]?.connectionState).toBe('new');
  });

  test('sem nada na tela, a sala também fica sabendo', () => {
    const { espectador, pedidos } = montar();
    espectador.reanunciar();
    expect(pedidos()).toEqual([[]]);
  });
});

describe('a aba escondida', () => {
  function documento(visibilityState = 'visible') {
    const falso = Object.assign(new EventTarget(), { visibilityState });
    const virar = (estado: string) => {
      falso.visibilityState = estado;
      falso.dispatchEvent(new Event('visibilitychange'));
    };
    const avisos: boolean[] = [];
    aoEsconder(falso as unknown as Document, (escondida) => avisos.push(escondida));
    return { virar, avisos };
  }

  test('só vale depois de 2 s, e voltar avisa na hora', () => {
    const { virar, avisos } = documento();
    virar('hidden');
    vi.advanceTimersByTime(1999);
    expect(avisos).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(avisos).toEqual([true]);
    virar('visible');
    expect(avisos).toEqual([true, false]);
  });

  test('uma olhada em outra aba por menos de 2 s não muda nada', () => {
    const { virar, avisos } = documento();
    virar('hidden');
    vi.advanceTimersByTime(1000);
    virar('visible');
    vi.advanceTimersByTime(10_000);
    expect(avisos).toEqual([]);
  });

  test('a página que já abre escondida também para de receber', () => {
    const { avisos } = documento('hidden');
    vi.advanceTimersByTime(2000);
    expect(avisos).toEqual([true]);
  });
});
