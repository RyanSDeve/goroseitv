import { describe, expect, it } from 'vitest';
import { sumidos } from './vida';

describe('sumidos', () => {
  it('derruba quem passa 45 s sem sinal', () => {
    const presencas = [
      { id: 'no-limite', ultimoSinal: 55_000 },
      { id: 'quase', ultimoSinal: 55_001 },
      { id: 'vivo', ultimoSinal: 100_000 },
    ];
    expect(sumidos(presencas, 100_000)).toEqual(['no-limite']);
  });

  it('derruba em 15 s a ligação que não mandou entrar, mesmo dando sinal', () => {
    const presencas = [
      { id: 'no-limite', ultimoSinal: 100_000, semEntrarDesde: 85_000 },
      { id: 'quase', ultimoSinal: 100_000, semEntrarDesde: 85_001 },
    ];
    expect(sumidos(presencas, 100_000)).toEqual(['no-limite']);
  });

  it('aceita outros tempos, para a prova do servidor', () => {
    const presencas = [
      { id: 'calado', ultimoSinal: 7_000 },
      { id: 'parado', ultimoSinal: 10_000, semEntrarDesde: 9_000 },
      { id: 'vivo', ultimoSinal: 8_000 },
    ];
    expect(sumidos(presencas, 10_000, { semSinal: 3_000, semEntrar: 1_000 })).toEqual(['calado', 'parado']);
  });

  it('não derruba ninguém de uma sala vazia', () => {
    expect(sumidos([], 100_000)).toEqual([]);
  });
});
