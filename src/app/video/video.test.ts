import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Mensagem } from '../../regras/protocolo';
import type { Visao } from '../../regras/sala';
import { assentar, ConexaoDeTeste } from './conexao-de-teste';
import { criarVideo } from './video';

function montar() {
  const enviadas: Mensagem[] = [];
  const conexoes: ConexaoDeTeste[] = [];
  const documento = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const video = criarVideo({
    enviar: (m) => enviadas.push(m),
    criarConexao: () => {
      const pc = new ConexaoDeTeste();
      conexoes.push(pc);
      return pc as unknown as RTCPeerConnection;
    },
    codecs: () => [],
    documento: documento as unknown as Document,
  });
  const virar = (estado: string) => {
    documento.visibilityState = estado;
    documento.dispatchEvent(new Event('visibilitychange'));
  };
  const vendo = () => enviadas.findLast((m) => m.tipo === 'assistir')?.vendo.map((v) => v.id);
  const abertas = () => conexoes.filter((c) => c.connectionState !== 'closed').length;
  return { video, enviadas, conexoes, virar, vendo, abertas };
}

const sala = (noArIds: string[], { eu = 'eu', noAr = false, plateia = [] as Visao['plateia'] } = {}) => ({
  tipo: 'sala' as const,
  visao: {
    voce: { id: eu, apelido: 'Kaio', noAr },
    transmissoes: noArIds.map((id, i) => ({ id, apelido: id, desde: i, som: false, estado: 'normal' as const })),
    plateia,
  },
});

const fonte = () => {
  const trilha = Object.assign(new EventTarget(), { contentHint: '' });
  const midia = { getVideoTracks: () => [trilha], getAudioTracks: () => [] } as unknown as MediaStream;
  return { iniciar: async () => midia, parar: () => {} };
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('o vídeo da sala', () => {
  test('abre a mais antiga sozinho, e junto põe a segunda', () => {
    const { video, vendo } = montar();
    video.mensagem(sala(['ana', 'bia']));
    expect(vendo()).toEqual(['ana']);
    video.junto('bia');
    expect(vendo()).toEqual(['ana', 'bia']);
    video.tirar('ana');
    expect(vendo()).toEqual(['bia']);
    video.ver('ana');
    expect(vendo()).toEqual(['ana']);
  });

  test('o que sai do ar é fechado', () => {
    const { video, vendo, abertas } = montar();
    video.mensagem(sala(['ana']));
    video.mensagem(sala([]));
    expect(vendo()).toEqual([]);
    expect(abertas()).toBe(0);
  });

  test('aba escondida não pede nada, e ao voltar pede o que estava', () => {
    const { video, vendo, virar, abertas } = montar();
    video.mensagem(sala(['ana', 'bia']));
    video.junto('bia');
    virar('hidden');
    vi.advanceTimersByTime(2000);
    expect(vendo()).toEqual([]);
    expect(abertas()).toBe(0);
    video.mensagem(sala(['ana', 'bia']));
    expect(abertas()).toBe(0);
    virar('visible');
    expect(vendo()).toEqual(['ana', 'bia']);
    expect(abertas()).toBe(2);
  });

  test('com uma tela por cima dos vídeos, nada é pedido; ao destampar, volta', () => {
    const { video, vendo, virar, abertas } = montar();
    video.mensagem(sala(['ana']));
    video.tampar(true);
    expect(vendo()).toEqual([]);
    expect(abertas()).toBe(0);
    // A aba escondida e a tela por cima não se anulam.
    virar('hidden');
    vi.advanceTimersByTime(2000);
    video.tampar(false);
    expect(abertas()).toBe(0);
    virar('visible');
    expect(vendo()).toEqual(['ana']);
  });

  test('a própria tela grande não pede nada; clicar no que já via volta como estava', () => {
    const { video, vendo } = montar();
    video.mensagem(sala(['ana', 'bia'], { noAr: true }));
    video.junto('bia');
    expect(video.grande()).toBe(false);
    video.maior();
    expect(video.grande()).toBe(true);
    expect(vendo()).toEqual([]);
    video.ver('bia');
    expect(vendo()).toEqual(['ana', 'bia']);
    video.maior();
    video.menor();
    expect(vendo()).toEqual(['ana', 'bia']);
  });

  test('sozinho no ar já fica grande; fora do ar, nunca', () => {
    const { video } = montar();
    video.mensagem(sala([], { noAr: true }));
    expect(video.grande()).toBe(true);
    video.mensagem(sala([]));
    expect(video.grande()).toBe(false);
  });

  test('voltou à sala com id novo: as conexões são refeitas e pedidas de novo', () => {
    const { video, enviadas, conexoes, abertas } = montar();
    video.mensagem(sala(['ana']));
    video.mensagem(sala(['ana'], { eu: 'eu2' }));
    const pedidos = enviadas.flatMap((m) => (m.tipo === 'assistir' ? m.vendo : []));
    expect(pedidos).toHaveLength(2);
    expect(pedidos[0]?.conexao).not.toBe(pedidos[1]?.conexao);
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(abertas()).toBe(1);
  });

  test('na fila, nenhuma conexão fica aberta e nada é pedido', async () => {
    const { video, enviadas, abertas } = montar();
    await video.transmitir(fonte());
    video.mensagem(sala(['ana'], { noAr: true, plateia: [{ id: 'leo', apelido: 'Léo', conexao: 'c1' }] }));
    await assentar();
    expect(abertas()).toBe(2);
    const quantas = enviadas.length;
    video.mensagem({ tipo: 'cheia', max: 10 });
    expect(abertas()).toBe(0);
    expect(enviadas).toHaveLength(quantas);
  });

  test('fora da sala, os envios fecham e a captura segue até mandarem parar', async () => {
    const { video, enviadas, abertas } = montar();
    await video.transmitir(fonte());
    video.mensagem(sala(['ana'], { noAr: true, plateia: [{ id: 'leo', apelido: 'Léo', conexao: 'c1' }] }));
    await assentar();
    const quantas = enviadas.length;
    video.foraDaSala();
    expect(abertas()).toBe(0);
    expect(enviadas).toHaveLength(quantas);
    expect(video.transmitindo()).toBe(true);
    expect(video.transmissoes()).toEqual([]);
  });

  test('o sinal vai para o lado certo', async () => {
    const { video, conexoes } = montar();
    await video.transmitir(fonte());
    video.mensagem(sala(['ana'], { noAr: true, plateia: [{ id: 'leo', apelido: 'Léo', conexao: 'c1' }] }));
    await assentar();
    const minha = video.vistas()[0]?.conexao ?? '';
    video.mensagem({ tipo: 'sinal', de: 'ana', conexao: minha, dados: { descricao: { type: 'offer', sdp: 'o' } } });
    video.mensagem({ tipo: 'sinal', de: 'leo', conexao: 'c1', dados: { descricao: { type: 'answer', sdp: 'r' } } });
    await assentar();
    const [paraLeo, deAna] = conexoes;
    expect(paraLeo?.remoteDescription?.type).toBe('answer');
    expect(deAna?.remoteDescription?.type).toBe('offer');
  });

  const comSom = (...ids: string[]) => {
    const mensagem = sala(ids);
    for (const t of mensagem.visao.transmissoes) Object.assign(t, { som: true });
    return mensagem;
  };
  const telaComSom = (superficie: string) => {
    const trilha = Object.assign(new EventTarget(), { contentHint: '', getSettings: () => ({ displaySurface: superficie }) });
    const midia = { getVideoTracks: () => [trilha], getAudioTracks: () => [new EventTarget()] } as unknown as MediaStream;
    return { iniciar: async () => midia, parar: () => {} };
  };

  test('um vídeo com som por vez: quem abre leva o som, o botão troca e desliga (RN-06)', () => {
    const { video } = montar();
    video.mensagem(comSom('ana', 'bia'));
    expect(video.ouvido()).toBe('ana');
    video.junto('bia');
    expect(video.ouvido()).toBe('bia');
    video.trocarSom('ana');
    expect(video.ouvido()).toBe('ana');
    video.trocarSom('ana');
    expect(video.ouvido()).toBeNull();
    video.trocarSom('bia');
    expect(video.ouvido()).toBe('bia');
    video.tirar('bia');
    expect(video.ouvido()).toBe('ana');
  });

  test('sem som na origem, não há o que ouvir', () => {
    const { video } = montar();
    video.mensagem(sala(['ana']));
    expect(video.ouvido()).toBeNull();
  });

  test.each([
    ['monitor', true],
    ['window', false],
  ])('transmitindo %s com som, não ouve os outros: %s', async (superficie, calado) => {
    const { video } = montar();
    await video.transmitir(telaComSom(superficie));
    video.mensagem(comSom('ana'));
    expect(video.telaInteiraComSom()).toBe(calado);
    expect(video.ouvido()).toBe(calado ? null : 'ana');
  });
});
