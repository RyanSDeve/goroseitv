import { describe, expect, test } from 'vitest';
import { aparelhoDe } from './aparelho';

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/141.0 Safari/537.36';
const pc = { captura: true, mobile: false, agente: WINDOWS };

describe('celular só assiste (RN-17)', () => {
  test('um PC que captura tela é pc', () => {
    expect(aparelhoDe(pc)).toBe('pc');
  });

  test('sem captura de tela é celular', () => {
    expect(aparelhoDe({ ...pc, captura: false })).toBe('celular');
  });

  test('o navegador que se diz móvel é celular', () => {
    expect(aparelhoDe({ ...pc, mobile: true })).toBe('celular');
  });

  test.each([
    'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 15; SM-X710) AppleWebKit/537.36 Chrome/141.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
    'Mozilla/5.0 (iPad; CPU OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  ])('Android, iPhone e iPad são celular: %s', (agente) => {
    expect(aparelhoDe({ ...pc, agente })).toBe('celular');
  });
});
