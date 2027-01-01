import { describe, expect, it } from 'vitest';
import { PRAZO_DE_VOLTA_MS, podeVoltar } from './retorno';

const chave = 'a'.repeat(36);
const pedido = { chave, agora: 1000 };

describe('podeVoltar', () => {
  it('guarda o lugar de quem saiu por 10 minutos', () => {
    expect(PRAZO_DE_VOLTA_MS).toBe(600_000);
  });

  it('aceita a chave certa de quem ainda está ligado, sem prazo', () => {
    expect(podeVoltar({ chave, ate: null }, { chave, agora: Number.MAX_SAFE_INTEGER })).toBe(true);
  });

  it('aceita a chave certa antes do prazo e recusa a partir dele', () => {
    expect(podeVoltar({ chave, ate: 1001 }, pedido)).toBe(true);
    expect(podeVoltar({ chave, ate: 1000 }, pedido)).toBe(false);
    expect(podeVoltar({ chave, ate: 5 }, pedido)).toBe(false);
  });

  it('recusa chave errada, parecida ou vazia', () => {
    for (const errada of ['b'.repeat(36), 'a'.repeat(35), `${chave}a`, '']) {
      expect(podeVoltar({ chave, ate: null }, { chave: errada, agora: 1 })).toBe(false);
    }
  });

  it('recusa quem não tem registro', () => {
    expect(podeVoltar(null, pedido)).toBe(false);
  });
});
