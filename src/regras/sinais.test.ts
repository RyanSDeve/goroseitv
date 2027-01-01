import { describe, expect, it } from 'vitest';
import { entrar, type Sala, sair } from './sala';
import { podeSinalizar } from './sinais';
import { assistir, parar, transmitir } from './transmissao';

// p1, p2, ... entram nessa ordem.
const cheia = (quantas: number): Sala =>
  Array.from({ length: quantas }, (_, i) => i + 1).reduce<Sala>(
    (sala, n) => entrar(sala, { id: `p${n}`, apelido: `Nome p${n}`, aparelho: 'pc', agora: n }).sala,
    [],
  );

const noAr = (sala: Sala, id: string, agora: number): Sala => transmitir(sala, id, { som: false, agora }).sala;
const pode = (sala: Sala, de: string, para: string, conexao: string) => podeSinalizar(sala, { de, para, conexao });

// p1 transmite; p2 e p3 assistem. p4 transmite e ninguém se cruza com p1. p5 só está na sala.
const montada = (): Sala => {
  let sala = noAr(noAr(cheia(5), 'p1', 10), 'p4', 20);
  sala = assistir(sala, 'p2', [{ id: 'p1', conexao: 'c2' }]);
  return assistir(sala, 'p3', [{ id: 'p1', conexao: 'c3' }]);
};

describe('podeSinalizar', () => {
  it('deixa os dois sentidos entre quem transmite e quem assiste', () => {
    expect(pode(montada(), 'p1', 'p2', 'c2')).toBe(true);
    expect(pode(montada(), 'p2', 'p1', 'c2')).toBe(true);
  });

  it('não deixa dois espectadores entre si', () => {
    expect(pode(montada(), 'p2', 'p3', 'c2')).toBe(false);
    expect(pode(montada(), 'p3', 'p2', 'c3')).toBe(false);
  });

  it('não deixa dois transmissores que não se assistem', () => {
    expect(pode(montada(), 'p1', 'p4', 'c2')).toBe(false);
    expect(pode(montada(), 'p4', 'p1', 'c2')).toBe(false);
  });

  it('não deixa quem não pediu para ver', () => {
    expect(pode(montada(), 'p5', 'p1', 'c2')).toBe(false);
    expect(pode(montada(), 'p1', 'p5', 'c2')).toBe(false);
  });

  it('não aceita a conexão de outro espectador', () => {
    expect(pode(montada(), 'p2', 'p1', 'c3')).toBe(false);
    expect(pode(montada(), 'p1', 'p2', 'c3')).toBe(false);
  });

  it('não aceita a conexão antiga', () => {
    const sala = assistir(montada(), 'p2', [{ id: 'p1', conexao: 'nova' }]);
    expect(pode(sala, 'p1', 'p2', 'c2')).toBe(false);
    expect(pode(sala, 'p1', 'p2', 'nova')).toBe(true);
  });

  it('não deixa quem está na fila, mesmo com um vendo forjado', () => {
    const sala = noAr(cheia(11), 'p1', 30).map((p) =>
      p.id === 'p11' ? { ...p, vendo: [{ id: 'p1', conexao: 'c' }] } : p,
    );
    expect(pode(sala, 'p11', 'p1', 'c')).toBe(false);
    expect(pode(sala, 'p1', 'p11', 'c')).toBe(false);
  });

  it('não deixa quem está na fila nem com uma transmissão forjada', () => {
    const sala = cheia(11).map((p) => {
      if (p.id === 'p11') return { ...p, noAr: { desde: 30, som: false, estado: 'normal' as const } };
      return p.id === 'p1' ? { ...p, vendo: [{ id: 'p11', conexao: 'c' }] } : p;
    });
    expect(pode(sala, 'p1', 'p11', 'c')).toBe(false);
    expect(pode(sala, 'p11', 'p1', 'c')).toBe(false);
  });

  it('não deixa ninguém sinalizar para si mesmo', () => {
    const sala = montada().map((p) => (p.id === 'p1' ? { ...p, vendo: [{ id: 'p1', conexao: 'c' }] } : p));
    expect(pode(sala, 'p1', 'p1', 'c')).toBe(false);
  });

  it('não deixa um id que não existe', () => {
    expect(pode(montada(), 'nada', 'p1', 'c2')).toBe(false);
    expect(pode(montada(), 'p1', 'nada', 'c2')).toBe(false);
  });

  it('corta depois de parar', () => {
    const sala = parar(montada(), 'p1');
    expect(pode(sala, 'p2', 'p1', 'c2')).toBe(false);
    expect(pode(sala, 'p1', 'p2', 'c2')).toBe(false);
  });

  it('corta depois de assistir lista vazia', () => {
    const sala = assistir(montada(), 'p2', []);
    expect(pode(sala, 'p2', 'p1', 'c2')).toBe(false);
    expect(pode(sala, 'p1', 'p2', 'c2')).toBe(false);
  });

  it('corta depois que alguém sai', () => {
    expect(pode(sair(montada(), 'p1'), 'p2', 'p1', 'c2')).toBe(false);
    expect(pode(sair(montada(), 'p2'), 'p1', 'p2', 'c2')).toBe(false);
  });
});
