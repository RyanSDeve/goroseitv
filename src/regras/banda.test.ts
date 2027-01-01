import { describe, expect, it } from 'vitest';
import { dividir, type Estado, iniciar, type Medida, mudarTeto } from './banda';

const M = 1_000_000;
const TETO = 12 * M;

const boa = (id: string, enviado = TETO): Medida => ({ id, enviado, disponivel: 50 * M, perda: 0, volta: 20 });
const apertada = (id: string, enviado = 4 * M): Medida => ({ ...boa(id, enviado), disponivel: M });
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

// Uma leitura a cada 2 s, como o transmissor vai fazer.
function mesa(teto = TETO) {
  let estado: Estado = iniciar(teto);
  let agora = 0;
  return {
    ler(medidas: Medida[]) {
      agora += 2000;
      const resposta = dividir(estado, medidas, agora);
      estado = resposta.estado;
      return resposta;
    },
    qualidade(novo: number) {
      estado = mudarTeto(estado, novo);
    },
  };
}

describe('dividir', () => {
  it.each([1, 2, 9])('sem aperto, %i espectadores ficam no teto da qualidade', (n) => {
    const m = mesa();
    for (let i = 0; i < 5; i++) {
      const r = m.ler(ids(n).map((id) => boa(id)));
      expect(r.tetos).toEqual(Object.fromEntries(ids(n).map((id) => [id, TETO])));
      expect(r.fraca).toBe(false);
    }
  });

  it('não muda nada sem plateia', () => {
    expect(mesa().ler([])).toMatchObject({ tetos: {}, fraca: false });
  });

  it('corta para 85% do que sai quando todos apertam por 2 leituras', () => {
    const m = mesa();
    m.ler([boa('a'), boa('b')]);
    expect(m.ler([apertada('a'), apertada('b')])).toMatchObject({ tetos: { a: TETO, b: TETO }, fraca: false });
    const r = m.ler([apertada('a'), apertada('b')]);
    expect(r.tetos).toEqual({ a: 3.4 * M, b: 3.4 * M });
    expect(r.fraca).toBe(true);
  });

  it.each([
    ['disponível abaixo de 90% do teto', { disponivel: 0.89 * TETO }],
    ['perda acima de 5%', { perda: 0.06 }],
    ['ida e volta 150 ms acima da menor', { volta: 171 }],
  ])('aperta com %s', (_, ruim) => {
    const m = mesa();
    m.ler([boa('a')]);
    m.ler([{ ...boa('a'), ...ruim }]);
    expect(m.ler([{ ...boa('a'), ...ruim }]).fraca).toBe(true);
  });

  it.each([
    ['disponível em 90%', { disponivel: 0.9 * TETO }],
    ['perda de 5%', { perda: 0.05 }],
    ['ida e volta 150 ms acima', { volta: 170 }],
  ])('não aperta com %s', (_, limite) => {
    const m = mesa();
    m.ler([boa('a')]);
    m.ler([{ ...boa('a'), ...limite }]);
    expect(m.ler([{ ...boa('a'), ...limite }]).fraca).toBe(false);
  });

  it('não conta como aperto a primeira leitura de quem acabou de entrar', () => {
    const m = mesa();
    m.ler([apertada('a')]);
    expect(m.ler([apertada('a')]).fraca).toBe(false);
  });

  it('não mexe em quem está bem quando só alguns apertam', () => {
    const m = mesa();
    m.ler([boa('a'), boa('b')]);
    for (let i = 0; i < 10; i++) {
      expect(m.ler([apertada('a'), boa('b')])).toMatchObject({ tetos: { a: TETO, b: TETO }, fraca: false });
    }
  });

  it('não dá menos de 1 Mbps a ninguém', () => {
    const m = mesa();
    const todos = ids(9).map((id) => apertada(id, 100_000));
    m.ler(todos);
    m.ler(todos);
    expect(Object.values(m.ler(todos).tetos)).toEqual(Array(9).fill(M));
  });

  // Dois espectadores com o upload cortado para 6,8 Mbps no total.
  function cortada() {
    const m = mesa();
    m.ler([boa('a'), boa('b')]);
    m.ler([apertada('a'), apertada('b')]);
    m.ler([apertada('a'), apertada('b')]);
    return m;
  }
  const calma = (m: ReturnType<typeof mesa>) => m.ler([boa('a', 3 * M), boa('b', 3 * M)]);

  it('sobe 10% depois de 10 s sem aperto, e de novo a cada 5 s', () => {
    const m = cortada(); // corte aos 6 s; daqui, uma leitura a cada 2 s
    const lidos = Array.from({ length: 11 }, () => calma(m).tetos.a as number);
    const vezes = lidos.map((teto) => Math.round(Math.log(teto / (3.4 * M)) / Math.log(1.1)));
    // leituras em 8, 10, 12, 14 | 16 (10 s de calma), 18, 20 | 22 (5 s depois), 24, 26 | 28
    expect(vezes).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3]);
  });

  it('volta ao teto inteiro e para de avisar', () => {
    const m = cortada();
    let r = calma(m);
    for (let i = 0; i < 60; i++) r = calma(m);
    expect(r).toMatchObject({ tetos: { a: TETO, b: TETO }, fraca: false });
  });

  it('um cliente ruim não impede a volta dos outros', () => {
    const m = cortada();
    let r = calma(m);
    for (let i = 0; i < 60; i++) r = m.ler([apertada('a'), boa('b')]);
    expect(r.tetos.b).toBe(TETO);
  });

  it('não sobe nem desce a cada leitura quando a internet oscila', () => {
    const m = cortada();
    const lidos = Array.from({ length: 20 }, (_, i) =>
      i % 2 ? calma(m).tetos.a : m.ler([apertada('a'), apertada('b')]).tetos.a,
    );
    expect(new Set(lidos)).toEqual(new Set([3.4 * M]));
  });

  it('divide o mesmo orçamento quando entra e sai gente', () => {
    const m = cortada();
    expect(m.ler([boa('a'), boa('b'), boa('c'), boa('d')]).tetos).toEqual({
      a: 1.7 * M,
      b: 1.7 * M,
      c: 1.7 * M,
      d: 1.7 * M,
    });
    expect(m.ler([boa('a')]).tetos).toEqual({ a: 6.8 * M });
    expect(m.ler([]).tetos).toEqual({});
    expect(m.ler([boa('a'), boa('b')]).tetos).toEqual({ a: 3.4 * M, b: 3.4 * M });
  });

  it('medida faltando não conta como aperto', () => {
    const m = mesa();
    for (let i = 0; i < 4; i++) {
      expect(m.ler([{ id: 'a' }, { id: 'b' }])).toMatchObject({ tetos: { a: TETO, b: TETO }, fraca: false });
    }
  });

  it('sem os bits enviados de um, usa a média dos outros', () => {
    const m = mesa();
    const sem: Medida = { id: 'b', disponivel: M };
    m.ler([boa('a'), boa('b')]);
    m.ler([apertada('a'), sem]);
    expect(m.ler([apertada('a'), sem]).tetos).toEqual({ a: 3.4 * M, b: 3.4 * M });
  });

  it('sem os bits enviados de ninguém, corta 15% do orçamento', () => {
    const m = mesa();
    const sem: Medida = { id: 'a', disponivel: M };
    m.ler([boa('a')]);
    m.ler([sem]);
    expect(m.ler([sem]).tetos).toEqual({ a: 0.85 * TETO });
  });

  it('um corte nunca aumenta o orçamento', () => {
    const m = cortada();
    m.ler([apertada('a', 20 * M), apertada('b', 20 * M)]);
    expect(m.ler([apertada('a', 20 * M), apertada('b', 20 * M)]).tetos).toEqual({ a: 3.4 * M, b: 3.4 * M });
  });

  it('segue o teto de uma qualidade nova', () => {
    const m = mesa();
    m.ler([boa('a')]);
    m.qualidade(4 * M);
    expect(m.ler([boa('a')]).tetos).toEqual({ a: 4 * M });
  });
});

it('o mínimo por pessoa nunca passa do teto', () => {
  const m = mesa(300_000);
  expect(m.ler([{ id: 'a' }]).tetos).toEqual({ a: 300_000 });
});

describe('mudarTeto', () => {
  it('esquece os tetos dados: a leitura seguinte não compara com a qualidade antiga', () => {
    let estado = iniciar(TETO);
    ({ estado } = dividir(estado, [apertada('a')], 0));
    ({ estado } = dividir(estado, [apertada('a')], 2000));
    expect(estado.apertos).toBe(1);
    estado = mudarTeto(estado, 4 * M);
    expect([estado.teto, estado.tetos, estado.apertos]).toEqual([4 * M, {}, 0]);
  });
});
