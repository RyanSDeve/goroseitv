import { afterEach, describe, expect, test, vi } from 'vitest';
import { telaDoNavegador } from './fonte';

function capturaFalsa() {
  const paradas: string[] = [];
  const midia = { getTracks: () => [{ stop: () => paradas.push('video') }] };
  const getDisplayMedia = vi.fn((_opcoes: unknown) => Promise.resolve(midia));
  vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia } });
  return { midia, getDisplayMedia, paradas };
}

afterEach(() => vi.unstubAllGlobals());

describe('a tela do navegador', () => {
  test('pede até 1920x1080 a 60, sem som e sem a própria aba', async () => {
    const { midia, getDisplayMedia } = capturaFalsa();
    expect(await telaDoNavegador().iniciar()).toBe(midia);
    expect(getDisplayMedia).toHaveBeenCalledExactlyOnceWith({
      video: {
        width: { ideal: 1920, max: 1920 },
        height: { ideal: 1080, max: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
      audio: false,
      selfBrowserSurface: 'exclude',
    });
  });

  test('pede a janela já no clique, sem esperar nada antes', () => {
    const { getDisplayMedia } = capturaFalsa();
    void telaDoNavegador().iniciar();
    expect(getDisplayMedia).toHaveBeenCalledOnce();
  });

  test('parar encerra as faixas, e parar sem ter começado não quebra', async () => {
    const { paradas } = capturaFalsa();
    const fonte = telaDoNavegador();
    fonte.parar();
    await fonte.iniciar();
    fonte.parar();
    fonte.parar();
    expect(paradas).toEqual(['video']);
  });
});
