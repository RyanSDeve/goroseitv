import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Estado, Opcoes } from './ajudante';
import { somDoAjudante } from './ligacao-do-som';

const trilha = (displaySurface: string, label: string) =>
  ({ label, getSettings: () => ({ displaySurface }) }) as unknown as MediaStreamTrack;

function montar() {
  let opcoes!: Opcoes;
  const ajudante = { pedir: vi.fn(), parar: vi.fn() };
  const faixa = {} as MediaStreamTrack;
  const saida = { faixa, tocar: vi.fn(), fechar: vi.fn() };
  const criarSaida = vi.fn(() => Promise.resolve(saida));
  const aplicar = vi.fn();
  const som = somDoAjudante({
    aplicar,
    criarSaida,
    criarAjudante: (o) => {
      opcoes = o;
      return ajudante;
    },
  });
  const mudar = async (estado: Estado['som']) => {
    opcoes.aoMudar({ ligado: true, som: estado });
    await new Promise((pronto) => setTimeout(pronto));
  };
  return { som, ajudante, saida, criarSaida, aplicar, faixa, mudar, opcoes: () => opcoes };
}

afterEach(() => vi.unstubAllGlobals());

describe('o som do ajudante na transmissão (RN-06)', () => {
  test('janela e tela pedem o som ao ajudante', () => {
    const m = montar();
    m.som.comecar(trilha('window', 'window:123:0'));
    expect(m.ajudante.pedir).toHaveBeenLastCalledWith('som janela 123');
    m.som.comecar(trilha('monitor', 'screen:0:0'));
    expect(m.ajudante.pedir).toHaveBeenLastCalledWith('som tela');
  });

  test('aba não chama o ajudante: o som dela já vem do navegador', () => {
    const m = montar();
    m.som.comecar(trilha('browser', 'web-contents-media-stream://1:2'));
    expect(m.ajudante.pedir).not.toHaveBeenCalled();
    expect(m.criarSaida).not.toHaveBeenCalled();
  });

  test('ligado, a faixa entra na transmissão e recebe o que chega', async () => {
    const m = montar();
    m.som.comecar(trilha('window', 'window:123:0'));
    await m.mudar('ligado');
    expect(m.aplicar).toHaveBeenLastCalledWith(m.faixa);
    const pcm = new ArrayBuffer(4);
    m.opcoes().aoSom(pcm);
    expect(m.saida.tocar).toHaveBeenCalledWith(pcm);
  });

  test('se o som cai, a faixa sai', async () => {
    const m = montar();
    m.som.comecar(trilha('window', 'window:123:0'));
    await m.mudar('ligado');
    await m.mudar('parado');
    expect(m.aplicar).toHaveBeenLastCalledWith(null);
  });

  test('parar solta o ajudante e a saída', async () => {
    const m = montar();
    m.som.comecar(trilha('window', 'window:123:0'));
    await m.mudar('ligado');
    m.som.parar();
    await Promise.resolve();
    expect(m.ajudante.parar).toHaveBeenCalledOnce();
    expect(m.saida.fechar).toHaveBeenCalledOnce();
    await m.mudar('ligado');
    expect(m.aplicar).toHaveBeenCalledOnce();
  });
});
