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
const sala = (escolha: Escolha, transmissoes: string[], noAr = false) => atualizar(escolha, { transmissoes, noAr });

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
