import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Mensagem } from '../../regras/protocolo';
import { assentar, ConexaoDeTeste } from './conexao-de-teste';
import { aoEsconder, criarEspectador } from './espectador';

function montar() {
  const enviadas: Mensagem[] = [];
  const conexoes: ConexaoDeTeste[] = [];
  let sorteios = 0;
  const espectador = criarEspectador({
    enviar: (m) => enviadas.push(m),
    criarConexao: () => {
      const pc = new ConexaoDeTeste();
      conexoes.push(pc);
      return pc as unknown as RTCPeerConnection;
    },
    // `addTrack` fica fora da comparação: aqui só interessa a primeira faixa.
    criarMidia: (trilha) => Object.defineProperty({ trilha }, 'addTrack', { value: () => {} }) as unknown as MediaStream,
    sortear: () => `c${++sorteios}`,
  });
  const pedidos = () => enviadas.flatMap((m) => (m.tipo === 'assistir' ? [m.vendo.map((v) => `${v.id} ${v.conexao}`)] : []));
  const estados = () => espectador.vistas().map((v) => `${v.id} ${v.conexao} ${v.estado}`);
  return { espectador, enviadas, conexoes, pedidos, estados };
}

const oferta = { descricao: { type: 'offer' as const, sdp: 'oferta' } };

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('quem assiste', () => {
  test('uma conexão por transmissão, e a lista inteira vai para a sala', () => {
    const { espectador, conexoes, pedidos, estados } = montar();
    espectador.pedir([]);
    expect(pedidos()).toEqual([]);
    espectador.pedir(['ana']);
    espectador.pedir(['ana', 'bia']);
    espectador.pedir(['ana', 'bia']);
    expect(pedidos()).toEqual([['ana c1'], ['ana c1', 'bia c2']]);
    expect(conexoes).toHaveLength(2);
    expect(estados()).toEqual(['ana c1 conectando', 'bia c2 conectando']);
  });

  test('responde a oferta, guardando o candidato que chegou antes', async () => {
    const { espectador, conexoes, enviadas } = montar();
    espectador.pedir(['ana']);
    espectador.sinal('ana', 'c1', { candidato: { candidate: 'cedo' } });
    espectador.sinal('ana', 'c1', oferta);
    await assentar();
    const [pc] = conexoes;
    expect(pc?.remoteDescription).toEqual({ type: 'offer', sdp: 'oferta' });
    expect(pc?.candidatos).toEqual(['cedo']);
    expect(enviadas.at(-1)).toEqual({
      tipo: 'sinal',
      para: 'ana',
      conexao: 'c1',
      dados: { descricao: { type: 'answer', sdp: 'resposta' } },
    });
    pc?.achar('meu');
    expect(enviadas.at(-1)).toMatchObject({ para: 'ana', conexao: 'c1', dados: { candidato: { candidate: 'meu' } } });
  });

  test('sinal de conexão antiga é ignorado', async () => {
    const { espectador, conexoes, enviadas } = montar();
    espectador.pedir(['ana']);
    espectador.sinal('ana', 'velha', oferta);
    espectador.sinal('bia', 'c1', oferta);
    await assentar();
    expect(conexoes[0]?.remoteDescription).toBeNull();
    expect(enviadas).toHaveLength(1);
  });

  test('o vídeo chega, e o primeiro quadro decodificado marca vendo', async () => {
    const { espectador, conexoes, estados } = montar();
    espectador.pedir(['ana']);
    conexoes[0]?.ontrack?.({ track: 'faixa' });
    expect(espectador.vistas()[0]?.midia).toEqual({ trilha: 'faixa' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(estados()).toEqual(['ana c1 conectando']);
    (conexoes[0] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(500);
    expect(estados()).toEqual(['ana c1 vendo']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(estados()).toEqual(['ana c1 vendo']);
    expect(conexoes).toHaveLength(1);
  });

  test('15 s sem quadro: tenta uma vez com conexão nova e depois desiste', async () => {
    const { espectador, conexoes, pedidos, estados } = montar();
    espectador.pedir(['ana', 'bia']);
    (conexoes[1] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(14_999);
    expect(conexoes).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(estados()).toEqual(['ana c3 conectando', 'bia c2 vendo']);
    expect(conexoes[0]?.connectionState).toBe('closed');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(estados()).toEqual(['ana c3 falhou', 'bia c2 vendo']);
    expect(conexoes[2]?.connectionState).toBe('closed');
    // Quem falhou sai do pedido: quem transmite para de enviar (RN-04).
    expect(pedidos().at(-1)).toEqual(['bia c2']);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(conexoes).toHaveLength(3);

    espectador.tentarDeNovo('ana');
    expect(estados()).toEqual(['ana c4 conectando', 'bia c2 vendo']);
    expect(pedidos().at(-1)).toEqual(['ana c4', 'bia c2']);
  });

  test('na primeira conexão, falha tenta de novo na hora; quem já viu passa a voltar sozinho', async () => {
    const { espectador, conexoes, estados } = montar();
    espectador.pedir(['ana']);
    conexoes[0]?.mudar('failed');
    expect(estados()).toEqual(['ana c2 conectando']);
    (conexoes[1] as ConexaoDeTeste).quadros = 5;
    await vi.advanceTimersByTimeAsync(500);
    conexoes[1]?.mudar('failed');
    expect(estados()).toEqual(['ana c2 voltando']);
  });

  test('primeira conexão que falha duas vezes fica no botão', () => {
    const { espectador, conexoes, estados } = montar();
    espectador.pedir(['ana']);
    conexoes[0]?.mudar('failed');
    conexoes[1]?.mudar('failed');
    expect(estados()).toEqual(['ana c2 falhou']);
  });

  test('tirar da tela fecha a conexão e o prazo dela', async () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.pedir([]);
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(pedidos().at(-1)).toEqual([]);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(conexoes).toHaveLength(1);
    expect(espectador.vistas()).toEqual([]);
  });

  test('esquecer fecha tudo sem avisar, e o pedido seguinte vai de novo', () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.esquecer();
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(pedidos()).toEqual([['ana c1']]);
    espectador.pedir(['ana']);
    expect(pedidos()).toEqual([['ana c1'], ['ana c2']]);
  });
});

describe('o som de quem assiste', () => {
  // Um MediaStream de mentira: só as faixas, na ordem em que chegaram.
  const faixas = (espectador: ReturnType<typeof montar>['espectador']) =>
    (espectador.vistas()[0]?.midia as unknown as { faixas: string[] } | null)?.faixas;

  function comFaixas() {
    const conexoes: ConexaoDeTeste[] = [];
    const enviadas: Mensagem[] = [];
    let sorteios = 0;
    const espectador = criarEspectador({
      enviar: (m) => enviadas.push(m),
      criarConexao: () => {
        const pc = new ConexaoDeTeste();
        conexoes.push(pc);
        return pc as unknown as RTCPeerConnection;
      },
      criarMidia: (primeira) => {
        const lista = [primeira];
        return { faixas: lista, addTrack: (t: MediaStreamTrack) => lista.push(t) } as unknown as MediaStream;
      },
      sortear: () => `c${++sorteios}`,
    });
    return { espectador, conexoes, enviadas };
  }

  test('as duas faixas vão no mesmo MediaStream, em qualquer ordem', () => {
    const { espectador, conexoes } = comFaixas();
    espectador.pedir(['ana']);
    conexoes[0]?.ontrack?.({ track: 'som' });
    const primeiro = espectador.vistas()[0]?.midia;
    conexoes[0]?.ontrack?.({ track: 'imagem' });
    expect(espectador.vistas()[0]?.midia).toBe(primeiro);
    expect(faixas(espectador)).toEqual(['som', 'imagem']);
  });

  test('na volta, as duas faixas novas tomam o lugar das velhas no primeiro quadro', async () => {
    const { espectador, conexoes } = comFaixas();
    espectador.pedir(['ana']);
    conexoes[0]?.ontrack?.({ track: 'imagem0' });
    conexoes[0]?.ontrack?.({ track: 'som0' });
    (conexoes[0] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(500);
    conexoes[0]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(1000);
    conexoes[1]?.ontrack?.({ track: 'imagem1' });
    conexoes[1]?.ontrack?.({ track: 'som1' });
    expect(faixas(espectador)).toEqual(['imagem0', 'som0']);
    (conexoes[1] as ConexaoDeTeste).quadros = 1;
    await vi.advanceTimersByTimeAsync(500);
    expect(faixas(espectador)).toEqual(['imagem1', 'som1']);
  });

  test('a resposta pede estéreo, aqui e do outro lado', async () => {
    const { espectador, conexoes, enviadas } = comFaixas();
    espectador.pedir(['ana']);
    (conexoes[0] as ConexaoDeTeste).resposta = 'm=audio 9 x 111\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 useinbandfec=1\r\n';
    espectador.sinal('ana', 'c1', oferta);
    await assentar();
    const sdp = conexoes[0]?.localDescription?.sdp;
    expect(sdp).toContain('useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000');
    expect(enviadas.at(-1)).toMatchObject({ dados: { descricao: { type: 'answer', sdp } } });
  });
});

// Chega o primeiro quadro na conexão de número `n`.
async function mostrarQuadro(conexoes: ConexaoDeTeste[], n: number) {
  conexoes[n]?.ontrack?.({ track: `faixa${n}` });
  (conexoes[n] as ConexaoDeTeste).quadros = 1;
  await vi.advanceTimersByTimeAsync(500);
}

async function vendo() {
  const tudo = montar();
  tudo.espectador.pedir(['ana']);
  await mostrarQuadro(tudo.conexoes, 0);
  return tudo;
}

describe('quem já viu e perdeu', () => {
  const imagem = (espectador: ReturnType<typeof montar>['espectador']) => espectador.vistas()[0]?.midia;

  test('falha: fica voltando com o último quadro e tenta em 1, 2, 4, 8, 10 e 10 s', async () => {
    const { espectador, conexoes, estados, pedidos } = await vendo();
    conexoes[0]?.mudar('failed');
    expect(estados()).toEqual(['ana c1 voltando']);
    expect(conexoes[0]?.connectionState).toBe('closed');
    expect(imagem(espectador)).toEqual({ trilha: 'faixa0' });
    for (const [i, espera] of [1, 2, 4, 8, 10, 10].entries()) {
      await vi.advanceTimersByTimeAsync(espera * 1000 - 1);
      expect(conexoes).toHaveLength(i + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(conexoes).toHaveLength(i + 2);
      expect(pedidos().at(-1)).toEqual([`ana c${i + 2}`]);
      conexoes[i + 1]?.mudar('failed');
      expect(estados()).toEqual([`ana c${i + 2} voltando`]);
    }
    expect(imagem(espectador)).toEqual({ trilha: 'faixa0' });
  });

  // Fechada a conexão, o Chrome pinta o vídeo de preto: a tela precisa segurar o quadro antes.
  test('a tela é avisada da volta com a conexão ainda aberta', async () => {
    const pc = new ConexaoDeTeste();
    const avisos: string[] = [];
    const espectador = criarEspectador({
      enviar: () => {},
      criarConexao: () => pc as unknown as RTCPeerConnection,
      criarMidia: () => ({}) as MediaStream,
      aoMudar: () => avisos.push(`${espectador.vistas()[0]?.estado} ${pc.connectionState}`),
    });
    espectador.pedir(['ana']);
    await mostrarQuadro([pc], 0);
    pc.mudar('failed');
    expect(avisos.at(-1)).toBe('voltando failed');
  });

  test('tentativa sem quadro em 8 s é trocada por outra', async () => {
    const { conexoes } = await vendo();
    conexoes[0]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(1000);
    await vi.advanceTimersByTimeAsync(7999);
    expect(conexoes[1]?.connectionState).not.toBe('closed');
    await vi.advanceTimersByTimeAsync(1);
    expect(conexoes[1]?.connectionState).toBe('closed');
    await vi.advanceTimersByTimeAsync(2000);
    expect(conexoes).toHaveLength(3);
  });

  test('a imagem nova só troca a velha no primeiro quadro, e a contagem recomeça', async () => {
    const { espectador, conexoes, estados } = await vendo();
    conexoes[0]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(1000);
    conexoes[1]?.ontrack?.({ track: 'faixa1' });
    expect(imagem(espectador)).toEqual({ trilha: 'faixa0' });
    await mostrarQuadro(conexoes, 1);
    expect(estados()).toEqual(['ana c2 vendo']);
    expect(imagem(espectador)).toEqual({ trilha: 'faixa1' });
    await vi.advanceTimersByTimeAsync(200_000);
    expect(estados()).toEqual(['ana c2 vendo']);
    conexoes[1]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(1000);
    expect(conexoes).toHaveLength(3);
  });

  test('`disconnected` só conta depois de 5 s; se voltar antes, nada muda', async () => {
    const { conexoes, estados } = await vendo();
    conexoes[0]?.mudar('disconnected');
    await vi.advanceTimersByTimeAsync(4999);
    conexoes[0]?.mudar('connected');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(estados()).toEqual(['ana c1 vendo']);
    conexoes[0]?.mudar('disconnected');
    await vi.advanceTimersByTimeAsync(5000);
    expect(estados()).toEqual(['ana c1 voltando']);
  });

  test('depois de 2 min, o botão; e ele tenta de novo como na primeira vez', async () => {
    const { espectador, conexoes, estados, pedidos } = await vendo();
    conexoes[0]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(119_999);
    expect(estados()[0]).toContain('voltando');
    await vi.advanceTimersByTimeAsync(1);
    expect(estados()[0]).toContain('falhou');
    expect(imagem(espectador)).toBeNull();
    expect(pedidos().at(-1)).toEqual([]);
    const quantas = conexoes.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(conexoes).toHaveLength(quantas);
    espectador.tentarDeNovo('ana');
    expect(estados()[0]).toContain('conectando');
  });

  test('a transmissão que acaba para as tentativas', async () => {
    const { espectador, conexoes } = await vendo();
    conexoes[0]?.mudar('failed');
    espectador.pedir([]);
    await vi.advanceTimersByTimeAsync(200_000);
    expect(conexoes).toHaveLength(1);
    expect(espectador.vistas()).toEqual([]);
  });

  test('a sala voltou: quem está voltando tenta na hora, com conexão nova', async () => {
    const { espectador, conexoes, pedidos, estados } = await vendo();
    conexoes[0]?.mudar('failed');
    await vi.advanceTimersByTimeAsync(1000);
    espectador.reanunciar();
    expect(conexoes).toHaveLength(3);
    expect(conexoes[1]?.connectionState).toBe('closed');
    expect(estados()).toEqual(['ana c3 voltando']);
    expect(pedidos().at(-1)).toEqual(['ana c3']);
  });
});

describe('a sala voltou', () => {
  test('o pedido vai de novo, mesmo igual, e nenhuma conexão é trocada', () => {
    const { espectador, conexoes, pedidos } = montar();
    espectador.pedir(['ana']);
    espectador.reanunciar();
    expect(pedidos()).toEqual([['ana c1'], ['ana c1']]);
    expect(conexoes).toHaveLength(1);
    expect(conexoes[0]?.connectionState).toBe('new');
  });

  test('sem nada na tela, a sala também fica sabendo', () => {
    const { espectador, pedidos } = montar();
    espectador.reanunciar();
    expect(pedidos()).toEqual([[]]);
  });
});

describe('a aba escondida', () => {
  function documento(visibilityState = 'visible') {
    const falso = Object.assign(new EventTarget(), { visibilityState });
    const virar = (estado: string) => {
      falso.visibilityState = estado;
      falso.dispatchEvent(new Event('visibilitychange'));
    };
    const avisos: boolean[] = [];
    aoEsconder(falso as unknown as Document, (escondida) => avisos.push(escondida));
    return { virar, avisos };
  }

  test('só vale depois de 2 s, e voltar avisa na hora', () => {
    const { virar, avisos } = documento();
    virar('hidden');
    vi.advanceTimersByTime(1999);
    expect(avisos).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(avisos).toEqual([true]);
    virar('visible');
    expect(avisos).toEqual([true, false]);
  });

  test('uma olhada em outra aba por menos de 2 s não muda nada', () => {
    const { virar, avisos } = documento();
    virar('hidden');
    vi.advanceTimersByTime(1000);
    virar('visible');
    vi.advanceTimersByTime(10_000);
    expect(avisos).toEqual([]);
  });

  test('a página que já abre escondida também para de receber', () => {
    const { avisos } = documento('hidden');
    vi.advanceTimersByTime(2000);
    expect(avisos).toEqual([true]);
  });
});
