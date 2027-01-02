import { describe, expect, test, vi } from 'vitest';
import { amplificador } from './amplificador';

function montar(estado: 'running' | 'suspended' = 'running') {
  const ganho = { gain: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
  const fonte = { connect: vi.fn(), disconnect: vi.fn() };
  const contexto = {
    state: estado,
    destination: {},
    resume: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
    createGain: () => ganho,
    createMediaStreamSource: vi.fn(() => fonte),
  };
  const amp = amplificador(() => contexto as unknown as AudioContext);
  const midia = { getAudioTracks: () => [{}] };
  const video = { volume: 1, muted: false, srcObject: midia } as unknown as HTMLVideoElement;
  return { amp, video, ganho, fonte, contexto };
}

describe('o volume de quem assiste, até 200%', () => {
  test('até 100% é o do próprio vídeo', () => {
    const m = montar();
    m.amp.aplicar(m.video, 0.4);
    expect(m.video.volume).toBe(0.4);
    expect(m.contexto.createMediaStreamSource).not.toHaveBeenCalled();
  });

  test('acima de 100% o som sai só pelo ganho', () => {
    const m = montar();
    m.amp.aplicar(m.video, 2);
    expect(m.video.volume).toBe(0);
    expect(m.ganho.gain.value).toBe(2);
    m.amp.aplicar(m.video, 1.5);
    expect(m.contexto.createMediaStreamSource).toHaveBeenCalledOnce();
    expect(m.ganho.gain.value).toBe(1.5);
  });

  test('voltando a 100% ou ficando mudo, o ganho é desligado', () => {
    const m = montar();
    m.amp.aplicar(m.video, 2);
    m.amp.aplicar(m.video, 1);
    expect(m.fonte.disconnect).toHaveBeenCalledOnce();
    expect(m.video.volume).toBe(1);
    m.amp.aplicar(m.video, 2);
    m.video.muted = true;
    m.amp.aplicar(m.video, 2);
    expect(m.fonte.disconnect).toHaveBeenCalledTimes(2);
  });

  test('sem permissão para o áudio, fica em 100% pelo vídeo', () => {
    const m = montar('suspended');
    m.amp.aplicar(m.video, 2);
    expect(m.video.volume).toBe(1);
    expect(m.contexto.resume).toHaveBeenCalled();
    expect(m.contexto.createMediaStreamSource).not.toHaveBeenCalled();
  });
});
