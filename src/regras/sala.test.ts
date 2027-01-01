import { describe, expect, it } from 'vitest';
import { entrar, type Pessoa, retomar, type Sala, sair, trocarApelido } from './sala';

const pessoa = (id: string, agora: number) => ({ id, apelido: `Nome ${id}`, aparelho: 'pc' as const, agora });

// p1, p2, ... entram nessa ordem.
const cheia = (quantas: number): Sala =>
  Array.from({ length: quantas }, (_, i) => i + 1).reduce<Sala>((sala, n) => entrar(sala, pessoa(`p${n}`, n)).sala, []);

const achar = (sala: Sala, id: string) => sala.find((p) => p.id === id);
const ids = (sala: Sala, fase: Pessoa['fase']) => sala.filter((p) => p.fase === fase).map((p) => p.id);

describe('entrar', () => {
  it('põe quem chega na sala, fora do ar e sem ver nada', () => {
    const { sala, recusa } = entrar([], { id: 'a', apelido: 'Jô', aparelho: 'celular', agora: 5 });
    expect(recusa).toBeNull();
    expect(sala).toEqual([
      { id: 'a', apelido: 'Jô', aparelho: 'celular', desde: 5, fase: 'sala', noAr: null, vendo: [] },
    ]);
  });

  it('permite nome repetido', () => {
    const primeira = entrar([], { id: 'a', apelido: 'Leo', aparelho: 'pc', agora: 1 }).sala;
    const { sala } = entrar(primeira, { id: 'b', apelido: 'Leo', aparelho: 'pc', agora: 2 });
    expect(sala.map((p) => p.apelido)).toEqual(['Leo', 'Leo']);
  });

  it('não duplica quem entra duas vezes com o mesmo id', () => {
    const sala = cheia(2);
    expect(entrar(sala, pessoa('p1', 50)).sala).toBe(sala);
  });

  it('deixa o 10º entrar e o 11º esperar na fila', () => {
    const sala = cheia(11);
    expect(achar(sala, 'p10')?.fase).toBe('sala');
    expect(achar(sala, 'p11')?.fase).toBe('fila');
  });

  it('aceita o 20º na fila e recusa o 21º por falta de lugar', () => {
    const sala = cheia(20);
    expect(achar(sala, 'p20')?.fase).toBe('fila');
    const resultado = entrar(sala, pessoa('p21', 21));
    expect(resultado.recusa).toBe('sem-lugar');
    expect(resultado.sala).toBe(sala);
  });
});

describe('sair', () => {
  it('promove a fila na ordem de chegada, mesmo com a sala remontada fora de ordem', () => {
    const remontada = [...cheia(13)].reverse();
    const uma = sair(remontada, 'p3');
    expect(achar(uma, 'p11')?.fase).toBe('sala');
    expect(ids(uma, 'fila').sort()).toEqual(['p12', 'p13']);
    const duas = sair(uma, 'p4');
    expect(achar(duas, 'p12')?.fase).toBe('sala');
    expect(ids(duas, 'fila')).toEqual(['p13']);
  });

  it('não promove ninguém quando sai quem está na fila', () => {
    const sala = sair(cheia(12), 'p11');
    expect(ids(sala, 'sala')).toHaveLength(10);
    expect(ids(sala, 'fila')).toEqual(['p12']);
  });

  it('não muda nada ao sair duas vezes', () => {
    const uma = sair(cheia(11), 'p1');
    expect(sair(uma, 'p1')).toBe(uma);
  });

  it('tira o id de quem saiu do que os outros estão vendo', () => {
    const vendo = [
      { id: 'p1', conexao: 'c1' },
      { id: 'p3', conexao: 'c3' },
    ];
    const sala = cheia(3).map((p) => (p.id === 'p2' ? { ...p, vendo } : p));
    const depois = sair(sala, 'p1');
    expect(achar(depois, 'p1')).toBeUndefined();
    expect(achar(depois, 'p2')?.vendo).toEqual([{ id: 'p3', conexao: 'c3' }]);
    expect(achar(depois, 'p3')).toBe(achar(sala, 'p3'));
  });
});

describe('retomar', () => {
  it('conserva lugar, transmissão e o que se via; só o apelido acompanha', () => {
    const vendo = [{ id: 'p1', conexao: 'c1' }];
    const noAr = { desde: 7, som: true, estado: 'espera' as const };
    const sala = cheia(11).map((p) => (p.id === 'p2' ? { ...p, noAr, vendo } : p));
    const depois = retomar(sala, 'p2', 'Nina');
    expect(achar(depois, 'p2')).toEqual({ ...achar(sala, 'p2'), apelido: 'Nina' });
    expect(achar(depois, 'p1')).toBe(achar(sala, 'p1'));
    expect(achar(retomar(sala, 'p11', 'Nome p11'), 'p11')?.fase).toBe('fila');
  });

  it('não muda nada com o mesmo apelido ou para quem já saiu', () => {
    const sala = cheia(2);
    expect(retomar(sala, 'p1', 'Nome p1')).toBe(sala);
    expect(retomar(sala, 'outro', 'Nina')).toBe(sala);
  });
});

describe('trocarApelido', () => {
  it('troca só o apelido de quem pediu', () => {
    const sala = cheia(2);
    const depois = trocarApelido(sala, 'p2', 'Nina');
    expect(achar(depois, 'p2')).toEqual({ ...achar(sala, 'p2'), apelido: 'Nina' });
    expect(achar(depois, 'p1')).toBe(achar(sala, 'p1'));
  });

  it('não muda nada para quem não está na sala', () => {
    const sala = cheia(2);
    expect(trocarApelido(sala, 'outro', 'Nina')).toEqual(sala);
  });
});
