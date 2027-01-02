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
  test('pede até 1920x1080 a 60, com o som da aba, sem o do computador e sem a própria aba', async () => {
    const { midia, getDisplayMedia } = capturaFalsa();
    expect(await telaDoNavegador().iniciar()).toBe(midia);
    expect(getDisplayMedia).toHaveBeenCalledExactlyOnceWith({
      video: {
        width: { ideal: 1920, max: 1920 },
        height: { ideal: 1080, max: 1080 },
        frameRate: { ideal: 60, max: 60 },
      },
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      systemAudio: 'exclude',
      windowAudio: 'exclude',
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

describe('a tela do navegador na qualidade escolhida (RN-15)', () => {
  const pedido = async (resolucao: '720p' | '1080p' | 'original', fps: 30 | 60) => {
    const { getDisplayMedia } = capturaFalsa();
    await telaDoNavegador({ resolucao, fps, som: true }).iniciar();
    return (getDisplayMedia.mock.lastCall?.[0] as { video?: MediaTrackConstraints } | undefined)?.video;
  };

  test('720p a 30', async () => {
    expect(await pedido('720p', 30)).toEqual({
      width: { ideal: 1280, max: 1280 },
      height: { ideal: 720, max: 720 },
      frameRate: { ideal: 30, max: 30 },
    });
  });

  test('original não limita o tamanho', async () => {
    expect(await pedido('original', 60)).toEqual({ frameRate: { ideal: 60, max: 60 } });
  });
});
