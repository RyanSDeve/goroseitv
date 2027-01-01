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

function montar(opcoes: { transmitindo?: () => boolean; comSom?: () => boolean; aoVoltar?: () => void } = {}) {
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

const entrada = { tipo: 'entrar', versao: 2, apelido: 'Kaio', aparelho: 'pc' };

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

  test('reanuncia com o som que a transmissão tem', () => {
    montar({ transmitindo: () => true, comSom: () => true });
    ultimo().abrir();
    ultimo().chegar(visao(false));
    expect(ultimo().mensagens).toEqual([entrada, { tipo: 'transmitir', som: true }]);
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

const CHAVE = { tipo: 'chave', chave: 'segredo-1' };
const comVolta = { ...entrada, volta: { id: 'a', chave: 'segredo-1' } };

// Entra, recebe o retrato e a chave.
function dentro(opcoes: Parameters<typeof montar>[0] = {}) {
  const tudo = montar(opcoes);
  ultimo().abrir();
  ultimo().chegar(visao());
  ultimo().chegar(CHAVE);
  return tudo;
}

// Cai e abre a ligação seguinte.
function voltar() {
  ultimo().cair();
  vi.advanceTimersByTime(1000);
  ultimo().abrir();
}

describe('voltar como a mesma pessoa', () => {
  test('a chave não sai da ligação, e vai com o id na volta', () => {
    const { recebidas } = dentro();
    expect(recebidas).toEqual([visao()]);
    voltar();
    expect(ultimo().mensagens).toEqual([comVolta]);
  });

  test('a página restaurada pelo navegador também volta com a chave', () => {
    const { janela } = dentro();
    janela.dispatchEvent(new Event('pagehide'));
    mostrar(janela, true);
    ultimo().abrir();
    expect(ultimo().mensagens).toEqual([comVolta]);
  });

  test.each([
    [true, { tipo: 'transmitir', som: false }],
    [false, { tipo: 'parar' }],
  ])('na volta, a sala é acertada com a captura da página (capturando: %s)', (capturando, acerto) => {
    const ordem: string[] = [];
    const aoVoltar = vi.fn(() => ordem.push(`voltou depois de ${ultimo().mensagens.at(-1)?.tipo}`));
    const { recebidas } = dentro({ transmitindo: () => capturando, aoVoltar });
    expect(aoVoltar).not.toHaveBeenCalled();
    voltar();
    ultimo().chegar(visao(true));
    ultimo().chegar(visao(true));
    expect(ultimo().mensagens).toEqual([comVolta, acerto]);
    expect(recebidas).toHaveLength(3);
    // O pedido do que se vê vai depois, já com o retrato aplicado.
    expect(ordem).toEqual([`voltou depois de ${acerto.tipo}`]);
  });

  test('parar durante a queda tira do ar ao voltar, mesmo passando pela fila', () => {
    let capturando = true;
    dentro({ transmitindo: () => capturando });
    ultimo().cair();
    capturando = false;
    vi.advanceTimersByTime(1000);
    ultimo().abrir();
    ultimo().chegar({ tipo: 'cheia', max: 10 });
    expect(ultimo().mensagens).toEqual([comVolta]);
    ultimo().chegar(visao(false));
    expect(ultimo().mensagens).toEqual([comVolta, { tipo: 'parar' }]);
  });
});

describe('ligação morta que não fechou', () => {
  test('35 s sem nada da sala: fecha e reabre na hora', () => {
    const { estados } = dentro();
    const morto = ultimo();
    vi.advanceTimersByTime(34_999);
    expect(Falso.todos).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(morto.fechado).toBe(1000);
    expect(Falso.todos).toHaveLength(2);
    expect(estados.at(-1)).toEqual(['caiu', undefined]);
    // O fechamento atrasado do que morreu não agenda outra volta.
    morto.cair();
    vi.advanceTimersByTime(20_000);
    expect(Falso.todos).toHaveLength(2);
  });

  test('o `q` ou qualquer mensagem adia o prazo', () => {
    dentro();
    for (const chega of ['q', visao(), 'q']) {
      vi.advanceTimersByTime(30_000);
      ultimo().chegar(chega);
    }
    expect(Falso.todos).toHaveLength(1);
  });

  test('com os timers da aba presos, o tique percebe', () => {
    const { ligacao } = dentro();
    const morto = ultimo();
    vi.setSystemTime(Date.now() + 40_000);
    ligacao.tique();
    expect(morto.fechado).toBe(1000);
    expect(Falso.todos).toHaveLength(2);
  });
});

describe('a internet voltou (`online`)', () => {
  const voltouARede = (janela: EventTarget) => janela.dispatchEvent(new Event('online'));

  test('tenta na hora e zera a espera', () => {
    const { janela } = dentro();
    for (const espera of [1, 2, 4, 8]) {
      ultimo().cair();
      vi.advanceTimersByTime(espera * 1000);
    }
    ultimo().cair();
    voltouARede(janela);
    expect(Falso.todos).toHaveLength(6);
    ultimo().cair();
    vi.advanceTimersByTime(1000);
    expect(Falso.todos).toHaveLength(7);
    vi.advanceTimersByTime(60_000);
    expect(Falso.todos).toHaveLength(7);
  });

  // Fechar o velho antes faria a sala tirar a pessoa, e o vídeo piscaria em quem assiste.
  test('com a ligação ainda aberta, abre a nova antes e só depois solta a velha', () => {
    const { janela, recebidas } = dentro();
    const velho = ultimo();
    voltouARede(janela);
    expect(Falso.todos).toHaveLength(2);
    expect(velho.fechado).toBeNull();
    ultimo().abrir();
    expect(ultimo().mensagens).toEqual([comVolta]);
    velho.chegar(visao(true));
    expect(recebidas).toHaveLength(1);
    ultimo().chegar(visao());
    expect(velho.fechado).toBe(1000);
  });

  test.each([4000, 4009])('não insiste depois do fechamento %i', (codigo) => {
    const { janela } = dentro();
    ultimo().cair(codigo);
    voltouARede(janela);
    expect(Falso.todos).toHaveLength(1);
  });

  test('a página guardada pelo navegador não volta para a sala', () => {
    const { janela } = dentro();
    janela.dispatchEvent(new Event('pagehide'));
    voltouARede(janela);
    expect(Falso.todos).toHaveLength(1);
  });
});
