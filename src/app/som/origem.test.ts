import { describe, expect, test } from 'vitest';
import { comandoDoSom } from './origem';

const trilha = (label: string, displaySurface?: string) =>
  ({ label, getSettings: () => ({ displaySurface }) }) as unknown as MediaStreamTrack;

describe('de onde vem o som', () => {
  test('janela: o número que o rótulo traz', () => {
    expect(comandoDoSom(trilha('window:1245678:0', 'window'))).toBe('som janela 1245678');
  });

  test('tela inteira: o som do PC', () => {
    expect(comandoDoSom(trilha('screen:0:0', 'monitor'))).toBe('som tela');
  });

  // RN-06: na dúvida, sem som; nunca o som errado.
  test.each([
    ['aba do navegador', 'web-contents-media-stream://12:3', 'browser'],
    ['janela que o navegador diz ser aba', 'window:12:0', 'browser'],
    ['rótulo de janela numa tela', 'window:12:0', 'monitor'],
    ['rótulo de tela numa janela', 'screen:0:0', 'window'],
    ['sem tipo de superfície', 'window:12:0', undefined],
    ['rótulo desconhecido', 'Tela 1', 'monitor'],
    ['sem número', 'window::0', 'window'],
    ['janela zero', 'window:0:0', 'window'],
    ['número que não é de janela', 'window:99999999999:0', 'window'],
    ['sobra depois', 'window:12:0 som tela', 'window'],
    ['sobra antes', 'x window:12:0', 'window'],
    ['sinal', 'window:-12:0', 'window'],
  ])('%s: sem som', (_, rotulo, superficie) => {
    expect(comandoDoSom(trilha(rotulo, superficie))).toBeNull();
  });
});
