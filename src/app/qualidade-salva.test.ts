import { afterEach, describe, expect, test, vi } from 'vitest';
import { PADRAO } from '../regras/qualidade';
import { guardarQualidade, lerQualidadeSalva } from './qualidade-salva';

afterEach(() => vi.unstubAllGlobals());

describe('a qualidade fica neste navegador', () => {
  test('guarda e lê na chave goroseitv.transmissao', () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (c: string) => guardado.get(c) ?? null,
      setItem: (c: string, v: string) => guardado.set(c, v),
    });
    expect(lerQualidadeSalva()).toEqual(PADRAO);
    guardarQualidade({ resolucao: '720p', fps: 30, som: false });
    expect([...guardado.keys()]).toEqual(['goroseitv.transmissao']);
    expect(lerQualidadeSalva()).toEqual({ resolucao: '720p', fps: 30, som: false });
  });

  test('com o armazenamento bloqueado, vale o padrão e guardar não quebra', () => {
    const recusar = () => {
      throw new DOMException('não', 'SecurityError');
    };
    vi.stubGlobal('localStorage', { getItem: recusar, setItem: recusar });
    expect(lerQualidadeSalva()).toEqual(PADRAO);
    expect(() => guardarQualidade(PADRAO)).not.toThrow();
  });
});
