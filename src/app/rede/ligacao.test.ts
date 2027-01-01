import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { MensagemDaSala } from '../../regras/protocolo';
import { type Estado, ligar, type Soquete } from './ligacao';

class Falso implements Soquete {
  static todos: Falso[] = [];
  readyState = 0;
  enviadas: string[] = [];
  fechado: number | null = null;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;

  constructor() {
    Falso.todos.push(this);
  }
  send(texto: string) {
    this.enviadas.push(texto);
  }
  close(codigo = 1000) {
    this.fechado = codigo;
    this.readyState = 3;
  }
  abrir() {
    this.readyState = 1;
    this.onopen?.();
  }
  cair(codigo = 1006) {
    this.readyState = 3;
    this.onclose?.({ code: codigo });
  }
  chegar(mensagem: unknown) {
    this.onmessage?.({ data: typeof mensagem === 'string' ? mensagem : JSON.stringify(mensagem) });
  }
  get mensagens() {
    return this.enviadas.map((t) => (t.startsWith('{') ? JSON.parse(t) : t));
  }
}

const visao = (noAr = false) => ({
  tipo: 'sala',
  visao: { voce: { id: 'a', apelido: 'Kaio', noAr }, transmissoes: [], plateia: [] },
});

const ultimo = () => Falso.todos.at(-1) as Falso;

function montar(opcoes: { transmitindo?: () => boolean } = {}) {
  const recebidas: MensagemDaSala[] = [];
  const estados: [Estado, number?][] = [];
  const janela = new EventTarget();
  const aoVersaoAntiga = vi.fn();
  const ligacao = ligar({
    abrir: () => new Falso(),
    janela,
    apelido: 'Kaio',
    aparelho: 'pc',
    aoMensagem: (m) => recebidas.push(m),
    aoEstado: (e, codigo) => estados.push([e, codigo]),
    aoVersaoAntiga,
    ...opcoes,
  });
  return { ligacao, recebidas, estados, janela, aoVersaoAntiga };
}

const mostrar = (janela: EventTarget, persisted: boolean) =>
  janela.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));

const entrada = { tipo: 'entrar', versao: 1, apelido: 'Kaio', aparelho: 'pc' };

beforeEach(() => {
  Falso.todos = [];
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe('ligação com a sala', () => {
  test('ao abrir, manda entrar', () => {
    montar();
    ultimo().abrir();
    expect(ultimo().mensagens).toEqual([entrada]);
  });

  test('só entrega mensagem válida', () => {
    const { recebidas } = montar();
    ultimo().abrir();
    for (const lixo of ['q', 'não é JSON', { tipo: 'sala' }, { tipo: 'inventada' }]) ultimo().chegar(lixo);
    ultimo().chegar(visao());
    expect(recebidas).toEqual([visao()]);
  });

  test('volta com espera de 1, 2, 4, 8, 10 e 10 s', () => {
    const { estados } = montar();
    for (const espera of [1, 2, 4, 8, 10, 10]) {
      const quantos = Falso.todos.length;
      ultimo().cair();
      expect(estados.at(-1)).toEqual(['caiu', undefined]);
      vi.advanceTimersByTime(espera * 1000 - 1);
      expect(Falso.todos).toHaveLength(quantos);
      vi.advanceTimersByTime(1);
      expect(Falso.todos).toHaveLength(quantos + 1);
    }
  });

  test('a espera recomeça depois que a sala responde', () => {
    const { estados } = montar();
    ultimo().cair();
    vi.advanceTimersByTime(1000);
    ultimo().cair();
    vi.advanceTimersByTime(2000);
    ultimo().abrir();
    ultimo().chegar(visao());
    expect(estados.at(-1)).toEqual(['ligada', undefined]);
    ultimo().cair(4002);
    vi.advanceTimersByTime(1000);
    expect(Falso.todos).toHaveLength(4);
  });

  test.each([4000, 4009])('não insiste depois do fechamento %i', (codigo) => {
    const { estados } = montar();
    ultimo().abrir();
    ultimo().cair(codigo);
    vi.advanceTimersByTime(60_000);
    expect(Falso.todos).toHaveLength(1);
    expect(estados.at(-1)).toEqual(['parada', codigo]);
  });

  test('versão antiga (4001) avisa quem recarrega a página', () => {
    const { aoVersaoAntiga } = montar();
    ultimo().cair(4001);
    vi.advanceTimersByTime(60_000);
    expect(aoVersaoAntiga).toHaveBeenCalledOnce();
    expect(Falso.todos).toHaveLength(1);
  });

  test('o tique manda `p` só com a ligação aberta', () => {
    const { ligacao } = montar();
    ligacao.tique();
    expect(ultimo().enviadas).toEqual([]);
    ultimo().abrir();
    ligacao.tique();
    expect(ultimo().enviadas.at(-1)).toBe('p');
  });

  test('o apelido trocado vai na hora e vale na reconexão', () => {
    const { ligacao } = montar();
    ultimo().abrir();
    ligacao.trocarApelido('Nina');
    expect(ultimo().mensagens.at(-1)).toEqual({ tipo: 'apelido', apelido: 'Nina' });
    ultimo().cair();
    vi.advanceTimersByTime(1000);
    ultimo().abrir();
    expect(ultimo().mensagens).toEqual([{ ...entrada, apelido: 'Nina' }]);
  });

  test('reanuncia a transmissão se a captura segue viva, mesmo depois de esperar na fila', () => {
    montar({ transmitindo: () => true });
    ultimo().abrir();
    ultimo().chegar({ tipo: 'cheia', max: 10 });
    expect(ultimo().mensagens).toEqual([entrada]);
    ultimo().chegar(visao(false));
    ultimo().chegar(visao(false));
    expect(ultimo().mensagens).toEqual([entrada, { tipo: 'transmitir', som: false }]);
  });

  test('sem captura, não reanuncia', () => {
    montar({ transmitindo: () => false });
    ultimo().abrir();
    ultimo().chegar(visao(false));
    expect(ultimo().mensagens).toEqual([entrada]);
  });

  test('`pagehide` fecha o socket e não tenta voltar; `pageshow` com persisted reabre', () => {
    const { janela } = montar();
    ultimo().abrir();
    janela.dispatchEvent(new Event('pagehide'));
    expect(ultimo().fechado).toBe(1000);
    ultimo().cair(1000);
    vi.advanceTimersByTime(60_000);
    expect(Falso.todos).toHaveLength(1);

    mostrar(janela, false);
    expect(Falso.todos).toHaveLength(1);
    mostrar(janela, true);
    expect(Falso.todos).toHaveLength(2);
  });

  test('o que ainda chega de um socket velho é ignorado', () => {
    const { janela, recebidas } = montar();
    const velho = ultimo();
    velho.abrir();
    janela.dispatchEvent(new Event('pagehide'));
    mostrar(janela, true);
    velho.chegar(visao());
    velho.cair();
    vi.advanceTimersByTime(60_000);
    expect(recebidas).toEqual([]);
    expect(Falso.todos).toHaveLength(2);
  });
});
