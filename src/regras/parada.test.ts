import { describe, expect, it } from 'vitest';
import { INICIAL, type Leitura, medir, type Parada } from './parada';

// Uma leitura por segundo; devolve se estava parada depois de cada uma.
function serie(leituras: Leitura[], inicio: Parada = INICIAL): boolean[] {
  let estado = inicio;
  return leituras.map((leitura, i) => {
    estado = medir(estado, leitura, i * 1000);
    return estado.parada;
  });
}

const vezes = (n: number, leitura: Leitura) => Array<Leitura>(n).fill(leitura);
const parada: Parada = { parada: true, desde: null };

describe('sem o ajudante', () => {
  it('avisa depois de 5 s abaixo de 10 fps', () => {
    expect(serie(vezes(6, { fps: 9 }))).toEqual([false, false, false, false, false, true]);
  });

  it('não avisa com 10 fps', () => {
    expect(serie(vezes(10, { fps: 10 }))).not.toContain(true);
  });

  it('uma leitura boa no meio recomeça a conta', () => {
    expect(serie([...vezes(5, { fps: 0 }), { fps: 60 }, ...vezes(5, { fps: 0 })])).not.toContain(true);
  });

  it('volta com 2 s normais', () => {
    expect(serie(vezes(3, { fps: 60 }), parada)).toEqual([true, true, false]);
  });

  it('um quadro solto não faz voltar', () => {
    expect(serie([{ fps: 60 }, { fps: 0 }, { fps: 60 }, { fps: 60 }], parada)).toEqual([true, true, true, true]);
  });

  it('leitura sem fps não conta para nenhum lado', () => {
    expect(serie([...vezes(3, { fps: 0 }), {}, ...vezes(5, { fps: 0 })])).not.toContain(true);
    expect(serie([{}, {}, {}], parada)).toEqual([true, true, true]);
  });
});

describe('com o ajudante', () => {
  it('vale o que ele diz da janela, na hora', () => {
    expect(serie([{ fps: 60, minimizada: true }, { fps: 0, minimizada: false }])).toEqual([true, false]);
  });

  it('janela visível e parada não é minimizada', () => {
    expect(serie(vezes(20, { fps: 0, minimizada: false }))).not.toContain(true);
  });

  it('se ele some, a conta do fps começa do zero', () => {
    const lidos = serie([...vezes(10, { fps: 0, minimizada: false }), ...vezes(6, { fps: 0 })]);
    expect(lidos.indexOf(true)).toBe(15);
  });

  it('não muda nada quando nada muda', () => {
    expect(medir(INICIAL, { fps: 60 }, 1000)).toBe(INICIAL);
  });
});
