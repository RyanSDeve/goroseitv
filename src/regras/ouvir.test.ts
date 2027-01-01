import { describe, expect, it } from 'vitest';
import { atualizar, INICIAL, type Ouvir, ouvido, trocar, type Vista } from './ouvir';

const com = (id: string): Vista => ({ id, som: true });
const sem = (id: string): Vista => ({ id, som: false });
const ouve = (estado: Ouvir, vistas: Vista[], telaInteiraComSom = false) =>
  ouvido(estado, { vistas, eu: 'eu', telaInteiraComSom });

const botao = (estado: Ouvir, id: string, vistas: Vista[]) =>
  trocar(estado, id, { vistas, eu: 'eu', telaInteiraComSom: false });

// A cada mudança na tela, como quem assiste vai fazer.
const passar = (...telas: Vista[][]) => telas.reduce(atualizar, INICIAL);

describe('ouvir', () => {
  it('ninguém para ouvir com a tela vazia', () => {
    expect(ouve(INICIAL, [])).toBeNull();
  });

  it('ouve a única aberta', () => {
    expect(ouve(passar([com('a')]), [com('a')])).toBe('a');
  });

  it('ver outro leva o som', () => {
    const vistas = [com('a'), com('b')];
    expect(ouve(passar([com('a')], vistas), vistas)).toBe('b');
    expect(ouve(passar([com('a')], [com('c')]), [com('c')])).toBe('c');
  });

  it('fechar passa ao que ficou', () => {
    const estado = passar([com('a')], [com('a'), com('b')], [com('a')]);
    expect(ouve(estado, [com('a')])).toBe('a');
  });

  it('a própria tela é sempre muda', () => {
    const vistas = [com('a'), com('eu')];
    expect(ouve(passar([com('a')], vistas), vistas)).toBe('a');
    expect(ouve(passar([com('eu')]), [com('eu')])).toBeNull();
    expect(ouve(botao(passar(vistas), 'eu', vistas), vistas)).toBe('a');
  });

  it('o botão leva o som para outra e, na que se ouve, desliga', () => {
    const vistas = [com('a'), com('b')];
    const emA = botao(passar([com('a')], vistas), 'a', vistas);
    expect(ouve(emA, vistas)).toBe('a');
    const calado = botao(emA, 'a', vistas);
    expect(ouve(calado, vistas)).toBeNull();
    expect(ouve(botao(calado, 'a', vistas), vistas)).toBe('a');
    expect(ouve(botao(calado, 'b', vistas), vistas)).toBe('b');
  });

  it('o botão desliga a que se ouve, mesmo com uma sem som aberta depois', () => {
    const vistas = [com('a'), sem('b')];
    expect(ouve(botao(passar([com('a')], vistas), 'a', vistas), vistas)).toBeNull();
  });

  it('calado continua calado ao abrir outra', () => {
    const calado = botao(passar([com('a')]), 'a', [com('a')]);
    expect(ouve(atualizar(calado, [com('a'), com('b')]), [com('a'), com('b')])).toBeNull();
  });

  it('quem não tem som não leva o de quem tem', () => {
    const vistas = [com('a'), sem('b')];
    expect(ouve(passar([com('a')], vistas), vistas)).toBe('a');
    expect(ouve(passar([sem('b')]), [sem('b')])).toBeNull();
  });

  it('som desligado e religado na origem não muda quem se ouve', () => {
    const vistas = [com('a'), com('b')];
    const estado = passar([com('a')], vistas, [com('a'), sem('b')], vistas);
    expect(ouve(estado, [com('a'), sem('b')])).toBe('a');
    expect(ouve(estado, vistas)).toBe('b');
  });

  it('quem transmite a tela inteira com som não ouve os outros', () => {
    expect(ouve(passar([com('a')]), [com('a')], true)).toBeNull();
  });

  it('não muda nada quando a tela é a mesma', () => {
    const estado = passar([com('a'), com('b')]);
    expect(atualizar(estado, [com('a'), com('b')])).toBe(estado);
  });
});
