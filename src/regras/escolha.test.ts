import { describe, expect, it } from 'vitest';
import {
  atualizar,
  type Escolha,
  esconder,
  INICIAL,
  junto,
  maior,
  menor,
  mostrar,
  pedido,
  propriaGrande,
  tirar,
  ver,
} from './escolha';

// Os ids vêm da visão, da transmissão mais antiga à mais nova.
const sala = (escolha: Escolha, transmissoes: string[], noAr = false, agora = 0) =>
  atualizar(escolha, { transmissoes, noAr, agora });

describe('o que abrir', () => {
  it('não pede nada com ninguém no ar', () => {
    expect(pedido(sala(INICIAL, []))).toEqual([]);
  });

  it('abre a transmissão mais antiga ao entrar com alguém no ar', () => {
    expect(sala(INICIAL, ['a', 'b']).vistas).toEqual(['a']);
  });

  it('não troca o que está aberto quando outra começa', () => {
    expect(sala(sala(INICIAL, ['b']), ['b', 'c']).vistas).toEqual(['b']);
  });

  it('abre a mais antiga quando a única vista acaba', () => {
    const vendo = ver(sala(INICIAL, ['a', 'b', 'c']), 'c');
    expect(sala(vendo, ['a', 'b']).vistas).toEqual(['a']);
  });

  it('só fecha a que acabou quando sobra outra na tela', () => {
    const duas = junto(sala(INICIAL, ['a', 'b', 'c']), 'c');
    expect(sala(duas, ['b', 'c']).vistas).toEqual(['c']);
  });

  it('troca a vista com ver', () => {
    const duas = junto(sala(INICIAL, ['a', 'b', 'c']), 'b');
    expect(ver(duas, 'c').vistas).toEqual(['c']);
  });

  it('soma com junto até 4, sem repetir', () => {
    let escolha = sala(INICIAL, ['a', 'b', 'c', 'd', 'e']);
    for (const id of ['b', 'b', 'c', 'd', 'e']) escolha = junto(escolha, id);
    expect(escolha.vistas).toEqual(['a', 'b', 'c', 'd']);
  });

  it('só tira quando há 2 ou mais na tela', () => {
    const uma = sala(INICIAL, ['a', 'b']);
    expect(tirar(uma, 'a')).toBe(uma);
    expect(tirar(junto(uma, 'b'), 'a').vistas).toEqual(['b']);
  });
});

describe('a vista que sumiu e voltou', () => {
  const duas = () => junto(sala(INICIAL, ['a', 'b', 'c']), 'b');

  it('é reposta no mesmo lado', () => {
    const sem = sala(duas(), ['b', 'c']);
    expect(sem.vistas).toEqual(['b']);
    expect(sala(sem, ['b', 'c', 'a']).vistas).toEqual(['a', 'b']);
  });

  it('toma de volta o lugar da que abriu sozinha', () => {
    const sem = sala(sala(INICIAL, ['a', 'b']), ['b']);
    expect(sem.vistas).toEqual(['b']);
    expect(sala(sem, ['b', 'a']).vistas).toEqual(['a']);
  });

  it('volta mesmo tendo sido a única no ar', () => {
    const sem = sala(sala(INICIAL, ['a']), []);
    expect(sala(sem, ['a']).vistas).toEqual(['a']);
  });

  it('as duas caem, uma de cada vez, e voltam na ordem de antes', () => {
    let escolha = sala(duas(), ['b', 'c']);
    escolha = sala(escolha, ['c']);
    expect(escolha.vistas).toEqual(['c']);
    escolha = sala(escolha, ['c', 'b']);
    expect(escolha.vistas).toEqual(['b']);
    expect(sala(escolha, ['c', 'b', 'a']).vistas).toEqual(['a', 'b']);
  });

  it('é lembrada por 10 minutos e não mais', () => {
    const sem = sala(duas(), ['b'], false, 1000);
    expect(sala(sem, ['b', 'a'], false, 600_999).vistas).toEqual(['a', 'b']);
    expect(sala(sem, ['b', 'a'], false, 601_000).vistas).toEqual(['b']);
  });

  it.each([
    ['ver', (e: Escolha) => ver(e, 'c')],
    ['junto', (e: Escolha) => junto(e, 'c')],
    ['tirar', (e: Escolha) => tirar(junto(e, 'c'), 'c')],
  ])('não é reposta se a pessoa escolheu outra coisa com %s', (_, escolher) => {
    const depois = escolher(sala(duas(), ['b', 'c']));
    expect(sala(depois, ['b', 'c', 'a']).vistas).toEqual(depois.vistas);
  });

  it('continua lembrada com a aba escondida e com a própria tela grande', () => {
    const sem = menor(maior(mostrar(esconder(sala(duas(), ['b'], true)))));
    expect(sala(sem, ['b', 'a'], true).vistas).toEqual(['a', 'b']);
  });
});

describe('a própria tela', () => {
  it('fica grande para quem transmite sozinho', () => {
    const so = sala(INICIAL, [], true);
    expect(propriaGrande(so)).toBe(true);
    expect(propriaGrande(menor(so))).toBe(true);
    expect(pedido(so)).toEqual([]);
  });

  it('dá lugar à outra transmissão que começa', () => {
    const escolha = sala(sala(INICIAL, [], true), ['a'], true);
    expect(propriaGrande(escolha)).toBe(false);
    expect(pedido(escolha)).toEqual(['a']);
  });

  it('alterna com maior e menor, sem receber as outras enquanto está grande', () => {
    const duas = junto(sala(INICIAL, ['a', 'b'], true), 'b');
    const grande = maior(duas);
    expect(propriaGrande(grande)).toBe(true);
    expect(pedido(grande)).toEqual([]);
    const pequena = menor(grande);
    expect(propriaGrande(pequena)).toBe(false);
    expect(pedido(pequena)).toEqual(['a', 'b']);
  });

  it('volta para a transmissão clicada com ver', () => {
    const grande = maior(sala(INICIAL, ['a', 'b'], true));
    const escolha = ver(grande, 'b');
    expect(propriaGrande(escolha)).toBe(false);
    expect(pedido(escolha)).toEqual(['b']);
  });

  it('não existe para quem não transmite', () => {
    const escolha = maior(sala(INICIAL, ['a']));
    expect(propriaGrande(escolha)).toBe(false);
    expect(pedido(escolha)).toEqual(['a']);
  });

  it('não volta grande sozinha depois de sair do ar e entrar de novo', () => {
    const grande = maior(sala(INICIAL, ['a'], true));
    const escolha = sala(sala(grande, ['a']), ['a'], true);
    expect(propriaGrande(escolha)).toBe(false);
  });
});

describe('aba escondida', () => {
  it('pede lista vazia e, ao voltar, o que estava', () => {
    const duas = junto(sala(INICIAL, ['a', 'b', 'c']), 'c');
    const escondida = esconder(duas);
    expect(pedido(escondida)).toEqual([]);
    expect(pedido(mostrar(escondida))).toEqual(['a', 'c']);
  });

  it('continua sem pedir nada quando a sala muda, e volta ao que sobrou', () => {
    const vendo = ver(sala(INICIAL, ['a', 'b']), 'b');
    const escondida = sala(esconder(vendo), ['a', 'd']);
    expect(pedido(escondida)).toEqual([]);
    expect(pedido(mostrar(escondida))).toEqual(['a']);
  });
});
