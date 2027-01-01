import { describe, expect, it } from 'vitest';
import { diferenca } from './conexoes';

const c = (id: string, conexao: string) => ({ id, conexao });

describe('diferenca', () => {
  it('abre o que falta e fecha o que sobra', () => {
    expect(diferenca([c('a', '1'), c('b', '2')], [c('b', '2'), c('d', '3')])).toEqual({
      abrir: [c('d', '3')],
      fechar: [c('a', '1')],
    });
  });

  it('fecha a antiga e abre a nova quando só a conexão muda', () => {
    expect(diferenca([c('a', 'velha')], [c('a', 'nova')])).toEqual({
      abrir: [c('a', 'nova')],
      fechar: [c('a', 'velha')],
    });
  });

  it('não mexe no que já está igual', () => {
    expect(diferenca([c('a', '1')], [{ id: 'a', conexao: '1', apelido: 'Nina' }])).toEqual({ abrir: [], fechar: [] });
  });

  it('não confunde id e conexão colados', () => {
    expect(diferenca([c('a-b', 'c')], [c('a', 'b-c')])).toEqual({
      abrir: [c('a', 'b-c')],
      fechar: [c('a-b', 'c')],
    });
  });

  it('abre uma vez o que vem repetido', () => {
    expect(diferenca([], [c('a', '1'), c('a', '1')])).toEqual({ abrir: [c('a', '1')], fechar: [] });
  });
});
