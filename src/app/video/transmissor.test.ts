import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Mensagem } from '../../regras/protocolo';
import { assentar, ConexaoDeTeste } from './conexao-de-teste';
import type { Fonte } from './fonte';
import { criarTransmissor } from './transmissor';

const CODECS = [
  { mimeType: 'video/VP8' },
  { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=42001f' },
  { mimeType: 'video/rtx' },
  { mimeType: 'video/H265' },
  { mimeType: 'video/H264', sdpFmtpLine: 'profile-level-id=64001f' },
];

const trilhaDeSom = () => new EventTarget() as unknown as MediaStreamTrack;

function fonteDeTeste(som?: MediaStreamTrack) {
  const trilha = Object.assign(new EventTarget(), { contentHint: '' });
  const midia = { getVideoTracks: () => [trilha], getAudioTracks: () => (som ? [som] : []) } as unknown as MediaStream;
  const fonte = { iniciar: vi.fn(() => Promise.resolve(midia)), parar: vi.fn() } satisfies Fonte;
  return { fonte, trilha };
}

function montar(teto?: number) {
  const aoMudar = vi.fn();
  const enviadas: Mensagem[] = [];
  const conexoes: ConexaoDeTeste[] = [];
  const transmissor = criarTransmissor({
    enviar: (m) => enviadas.push(m),
    criarConexao: () => {
      const pc = new ConexaoDeTeste();
      conexoes.push(pc);
      return pc as unknown as RTCPeerConnection;
    },
    codecs: () => CODECS as never,
    teto,
    aoMudar,
  });
  return { transmissor, enviadas, conexoes, aoMudar };
}

const ana = { id: 'ana', conexao: 'c1' };
const bia = { id: 'bia', conexao: 'c2' };

async function noAr(teto?: number) {
  const tudo = montar(teto);
  const fonte = fonteDeTeste();
  expect(await tudo.transmissor.iniciar(fonte.fonte)).toBe(true);
  return { ...tudo, ...fonte };
}

describe('quem transmite', () => {
  test('avisa a sala e marca a imagem como movimento', async () => {
    const { enviadas, trilha, transmissor } = await noAr();
    expect(enviadas).toEqual([{ tipo: 'transmitir', som: false }]);
    expect(trilha.contentHint).toBe('motion');
    expect(transmissor.ativo()).toBe(true);
  });

  test('cancelar a escolha da janela não é erro e não avisa nada', async () => {
    const { transmissor, enviadas } = montar();
    const recusada = { iniciar: () => Promise.reject(new DOMException('não', 'NotAllowedError')), parar: () => {} };
    expect(await transmissor.iniciar(recusada)).toBe(false);
    expect(transmissor.ativo()).toBe(false);
    expect(enviadas).toEqual([]);
    const quebrada = { iniciar: () => Promise.reject(new DOMException('x', 'NotReadableError')), parar: () => {} };
    await expect(transmissor.iniciar(quebrada)).rejects.toThrow('x');
    expect(await transmissor.iniciar(fonteDeTeste().fonte)).toBe(true);
  });

  test('sem plateia, nenhuma conexão; sem captura, a plateia não abre nada', async () => {
    const { transmissor, conexoes } = await noAr();
    transmissor.atualizar([]);
    expect(conexoes).toHaveLength(0);
    const parado = montar();
    parado.transmissor.atualizar([ana]);
    expect(parado.conexoes).toHaveLength(0);
  });

  test('uma conexão por espectador, com a oferta, o teto e o H.264 High primeiro', async () => {
    const { transmissor, conexoes, enviadas, trilha } = await noAr();
    transmissor.atualizar([ana, bia]);
    transmissor.atualizar([ana, bia]);
    await assentar();

    expect(conexoes).toHaveLength(2);
    const [envio] = conexoes[0]?.transceivers ?? [];
    expect(envio?.trilha).toBe(trilha);
    expect(envio?.opcoes).toMatchObject({
      direction: 'sendonly',
      sendEncodings: [{ maxBitrate: 12_000_000, maxFramerate: 60 }],
    });
    expect(envio?.codecs.map((c) => `${c.mimeType} ${c.sdpFmtpLine ?? ''}`.trim())).toEqual([
      'video/H264 profile-level-id=64001f',
      'video/H264 profile-level-id=42001f',
      'video/VP8',
      'video/rtx',
    ]);
    expect(enviadas.slice(1)).toEqual([
      { tipo: 'sinal', para: 'ana', conexao: 'c1', dados: { descricao: { type: 'offer', sdp: 'oferta' } } },
      { tipo: 'sinal', para: 'bia', conexao: 'c2', dados: { descricao: { type: 'offer', sdp: 'oferta' } } },
    ]);
  });

  test('o teto pode ser outro', async () => {
    const { transmissor, conexoes } = await noAr(300_000);
    transmissor.atualizar([ana]);
    expect(conexoes[0]?.transceivers[0]?.opcoes.sendEncodings?.[0]?.maxBitrate).toBe(300_000);
  });

  test('a resposta entra com o início de bitrate, e o tamanho é mantido depois de conectar', async () => {
    const { transmissor, conexoes } = await noAr();
    transmissor.atualizar([ana]);
    const resposta = 'm=video 9 x 96\r\na=rtpmap:96 H264/90000\r\na=fmtp:96 a=1\r\n';
    transmissor.sinal('ana', 'c1', { candidato: { candidate: 'cedo' } });
    transmissor.sinal('ana', 'c1', { descricao: { type: 'answer', sdp: resposta } });
    await assentar();
    const [pc] = conexoes;
    expect(pc?.remoteDescription?.sdp).toContain('x-google-start-bitrate=4000');
    expect(pc?.candidatos).toEqual(['cedo']);
    expect(pc?.transceivers[0]?.parametros.degradationPreference).toBeUndefined();
    pc?.mudar('connected');
    await assentar();
    expect(pc?.transceivers[0]?.parametros.degradationPreference).toBe('maintain-resolution');
  });

  test('sinal de conexão antiga, de outra pessoa ou oferta é ignorado', async () => {
    const { transmissor, conexoes } = await noAr();
    transmissor.atualizar([ana]);
    transmissor.sinal('ana', 'velha', { descricao: { type: 'answer', sdp: 'r' } });
    transmissor.sinal('bia', 'c1', { descricao: { type: 'answer', sdp: 'r' } });
    transmissor.sinal('ana', 'c1', { descricao: { type: 'offer', sdp: 'o' } });
    await assentar();
    expect(conexoes[0]?.remoteDescription).toBeNull();
  });

  test('quem sai da plateia tem a conexão fechada, e conexão nova substitui a velha', async () => {
    const { transmissor, conexoes } = await noAr();
    transmissor.atualizar([ana, bia]);
    transmissor.atualizar([{ id: 'ana', conexao: 'c9' }]);
    expect(conexoes.map((c) => c.connectionState)).toEqual(['closed', 'closed', 'new']);
    expect(transmissor.envios().map((e) => `${e.id} ${e.conexao}`)).toEqual(['ana c9']);
  });

  test('parar fecha tudo e avisa; o fim da faixa vale o mesmo que parar', async () => {
    const um = await noAr();
    um.transmissor.atualizar([ana]);
    um.transmissor.parar();
    um.transmissor.parar();
    expect(um.conexoes[0]?.connectionState).toBe('closed');
    expect(um.fonte.parar).toHaveBeenCalledOnce();
    expect(um.enviadas.filter((m) => m.tipo === 'parar')).toHaveLength(1);
    expect(um.transmissor.ativo()).toBe(false);

    const outro = await noAr();
    outro.trilha.dispatchEvent(new Event('ended'));
    expect(outro.transmissor.ativo()).toBe(false);
    expect(outro.enviadas.at(-1)).toEqual({ tipo: 'parar' });
  });

  test('parar enquanto a pessoa ainda escolhe a janela não deixa a captura ligada', async () => {
    const { transmissor, enviadas } = montar();
    const { fonte } = fonteDeTeste();
    const indo = transmissor.iniciar(fonte);
    transmissor.parar();
    expect(await indo).toBe(false);
    expect(fonte.parar).toHaveBeenCalled();
    expect(transmissor.ativo()).toBe(false);
    expect(enviadas).toEqual([]);
  });

  test('a própria imagem existe só no ar, e parar avisa a tela, também pelo fim da faixa', async () => {
    const { transmissor, trilha, aoMudar } = await noAr();
    expect(transmissor.midia()?.getVideoTracks()).toEqual([trilha]);
    trilha.dispatchEvent(new Event('ended'));
    expect(transmissor.midia()).toBeNull();
    expect(aoMudar).toHaveBeenCalledOnce();
    transmissor.parar();
    expect(aoMudar).toHaveBeenCalledOnce(); // já estava fora
  });
});

describe('o bitrate se ajusta ao upload', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const M = 1_000_000;
  // Quanto cada conexão diz ter mandado, em bytes acumulados.
  function rede(conexoes: ConexaoDeTeste[]) {
    const mandados = new Map<ConexaoDeTeste, number>();
    // Passa o tempo de uma leitura, com todos mandando `mbps` e perdendo `perda`.
    return async (vezes: number, mbps: number, perda: number) => {
      for (let i = 0; i < vezes; i++) {
        for (const pc of conexoes) {
          const total = (mandados.get(pc) ?? 0) + (mbps * M * 2) / 8;
          mandados.set(pc, total);
          pc.relatorio = [
            { id: 'v', type: 'outbound-rtp', kind: 'video', bytesSent: total },
            { id: 'r', type: 'remote-inbound-rtp', kind: 'video', fractionLost: perda },
          ];
        }
        await vi.advanceTimersByTimeAsync(2000);
      }
    };
  }
  const tetos = (conexoes: ConexaoDeTeste[]) =>
    conexoes.map((c) => (c.transceivers[0]?.parametros.encodings as { maxBitrate?: number }[] | undefined)?.[0]?.maxBitrate);

  async function comDois() {
    const tudo = await noAr();
    tudo.transmissor.atualizar([ana, bia]);
    await assentar();
    for (const pc of tudo.conexoes) pc.mudar('connected');
    return { ...tudo, passar: rede(tudo.conexoes) };
  }

  test('todos apertados: divide o que sai, mantendo o tamanho, e avisa depois de 5 s', async () => {
    const { transmissor, conexoes, passar, aoMudar } = await comDois();
    await passar(2, 12, 0);
    await passar(2, 4, 0.1);
    expect(tetos(conexoes)).toEqual([3.4 * M, 3.4 * M]);
    expect(conexoes[0]?.transceivers[0]?.parametros.degradationPreference).toBe('maintain-resolution');
    expect(transmissor.fraca()).toBe(false);
    await passar(2, 3, 0);
    expect(transmissor.fraca()).toBe(false);
    await passar(1, 3, 0);
    expect(transmissor.fraca()).toBe(true);
    expect(aoMudar).toHaveBeenCalledOnce();
  });

  test('a internet melhora: o teto volta e o aviso some', async () => {
    const { transmissor, conexoes, passar, aoMudar } = await comDois();
    await passar(2, 12, 0);
    await passar(2, 4, 0.1);
    await passar(100, 3, 0);
    expect(tetos(conexoes)).toEqual([12 * M, 12 * M]);
    expect(transmissor.fraca()).toBe(false);
    expect(aoMudar).toHaveBeenCalledTimes(2);
  });

  test('a subida da estimativa no começo não corta nada', async () => {
    const { conexoes } = await comDois();
    for (const disponivel of [4, 6, 8, 10, 12, 13]) {
      for (const pc of conexoes) {
        pc.relatorio = [
          { id: 'v', type: 'outbound-rtp', kind: 'video', bytesSent: 1, qualityLimitationReason: 'bandwidth' },
          { id: 'p', type: 'candidate-pair', nominated: true, state: 'succeeded', availableOutgoingBitrate: disponivel * M },
        ];
      }
      await vi.advanceTimersByTimeAsync(2000);
    }
    expect(tetos(conexoes)).toEqual([undefined, undefined]); // nunca precisou mexer
  });

  test('sem plateia, nada é lido; sair do ar esquece o aperto', async () => {
    const { transmissor, conexoes, passar } = await comDois();
    await passar(2, 12, 0);
    await passar(5, 4, 0.1);
    expect(transmissor.fraca()).toBe(true);
    const lidas = vi.spyOn(conexoes[0] as ConexaoDeTeste, 'getStats');
    transmissor.atualizar([]);
    expect(transmissor.fraca()).toBe(false);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(lidas).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    transmissor.parar();
    await transmissor.iniciar(fonteDeTeste().fonte);
    transmissor.atualizar([ana]);
    expect(conexoes.at(-1)?.transceivers[0]?.opcoes.sendEncodings?.[0]?.maxBitrate).toBe(12 * M);
  });
});

describe('o som na conexão', () => {
  const audio = (pc?: ConexaoDeTeste) => pc?.transceivers[1];
  const comSom = async (som?: MediaStreamTrack) => {
    const tudo = montar();
    await tudo.transmissor.iniciar(fonteDeTeste(som).fonte);
    return tudo;
  };

  test('toda conexão nasce com o transceptor de áudio, vazio quando não há som', async () => {
    const { transmissor, conexoes, enviadas } = await comSom();
    transmissor.atualizar([ana, bia]);
    expect(conexoes.map((c) => [audio(c)?.trilha, audio(c)?.opcoes.direction])).toEqual([
      ['audio', 'sendonly'],
      ['audio', 'sendonly'],
    ]);
    expect(enviadas[0]).toEqual({ tipo: 'transmitir', som: false });
    expect(transmissor.comSom()).toBe(false);
  });

  test('a fonte com som sai com som', async () => {
    const som = trilhaDeSom();
    const { transmissor, conexoes, enviadas } = await comSom(som);
    transmissor.atualizar([ana]);
    expect(audio(conexoes[0])?.trilha).toBe(som);
    expect(enviadas[0]).toEqual({ tipo: 'transmitir', som: true });
    expect(transmissor.comSom()).toBe(true);
  });

  test('ligar, trocar e desligar usa replaceTrack, sem nova oferta, e avisa a sala do que mudou', async () => {
    const { transmissor, conexoes, enviadas } = await comSom();
    transmissor.atualizar([ana, bia]);
    await assentar();
    const antes = enviadas.length;
    const [um, outro] = [trilhaDeSom(), trilhaDeSom()];
    transmissor.som(um);
    transmissor.som(um);
    transmissor.som(outro);
    transmissor.som(null);
    await assentar();
    for (const pc of conexoes) expect(audio(pc)?.trocas).toEqual([um, outro, null]);
    expect(conexoes).toHaveLength(2);
    expect(enviadas.slice(antes)).toEqual([
      { tipo: 'transmitir', som: true },
      { tipo: 'transmitir', som: false },
    ]);
  });

  test('quem chega depois recebe o som de agora', async () => {
    const { transmissor, conexoes } = await comSom();
    const som = trilhaDeSom();
    transmissor.som(som);
    transmissor.atualizar([ana]);
    expect(audio(conexoes[0])?.trilha).toBe(som);
  });

  test('a faixa de som que acaba vira sem som, e a imagem segue', async () => {
    const som = trilhaDeSom();
    const { transmissor, enviadas } = await comSom(som);
    (som as unknown as EventTarget).dispatchEvent(new Event('ended'));
    expect(enviadas.at(-1)).toEqual({ tipo: 'transmitir', som: false });
    expect(transmissor.ativo()).toBe(true);
  });

  test('fora do ar, o som é ignorado e não fica guardado', async () => {
    const { transmissor, conexoes, enviadas } = montar();
    transmissor.som(trilhaDeSom());
    expect(enviadas).toEqual([]);
    await transmissor.iniciar(fonteDeTeste(trilhaDeSom()).fonte);
    transmissor.parar();
    expect(transmissor.comSom()).toBe(false);
    await transmissor.iniciar(fonteDeTeste().fonte);
    transmissor.atualizar([ana]);
    expect(audio(conexoes.at(-1))?.trilha).toBe('audio');
  });

  test('a resposta entra com o Opus em estéreo', async () => {
    const { transmissor, conexoes } = await comSom();
    transmissor.atualizar([ana]);
    const resposta = 'm=audio 9 x 111\r\na=rtpmap:111 opus/48000/2\r\na=fmtp:111 useinbandfec=1\r\n';
    transmissor.sinal('ana', 'c1', { descricao: { type: 'answer', sdp: resposta } });
    await assentar();
    expect(conexoes[0]?.remoteDescription?.sdp).toContain('useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000');
  });
});

describe('a qualidade escolhida (RN-15)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const q720 = { resolucao: '720p', fps: 30, som: true } as const;
  const codificacao = (pc?: ConexaoDeTeste) =>
    (pc?.transceivers[0]?.parametros.encodings as Record<string, number>[] | undefined)?.[0];
  // Uma captura de 1920x1080 que obedece, ou não, ao pedido de mudar de tamanho.
  async function noArEm1080(obedece: boolean) {
    const tudo = montar();
    const { fonte, trilha } = fonteDeTeste();
    const tamanho = { width: 1920, height: 1080 };
    const pedidos: MediaTrackConstraints[] = [];
    Object.assign(trilha, {
      getSettings: () => ({ ...tamanho }),
      applyConstraints: async (r: { height?: { max: number }; width?: { max: number } }) => {
        pedidos.push(r as MediaTrackConstraints);
        if (obedece) Object.assign(tamanho, { width: r.width?.max ?? 1920, height: r.height?.max ?? 1080 });
      },
    });
    await tudo.transmissor.iniciar(fonte);
    tudo.transmissor.atualizar([ana]);
    await assentar();
    tudo.conexoes[0]?.mudar('connected');
    await assentar();
    return { ...tudo, pedidos };
  }

  test('troca ao vivo: pede à captura e baixa o teto, sem nova conexão nem oferta', async () => {
    const { transmissor, conexoes, enviadas, pedidos } = await noArEm1080(true);
    const antes = enviadas.length;
    transmissor.qualidade(q720);
    await assentar();
    expect(pedidos.at(-1)).toMatchObject({ height: { max: 720 }, frameRate: { max: 30 } });
    expect(codificacao(conexoes[0])).toMatchObject({ maxBitrate: 4_000_000, maxFramerate: 30, scaleResolutionDownBy: 1 });
    expect(conexoes).toHaveLength(1);
    expect(enviadas).toHaveLength(antes);
  });

  test('captura que não obedece: o envio reduz, e volta ao subir a qualidade', async () => {
    const { transmissor, conexoes } = await noArEm1080(false);
    transmissor.qualidade(q720);
    await assentar();
    expect(codificacao(conexoes[0])).toMatchObject({ scaleResolutionDownBy: 1.5, maxFramerate: 30 });
    transmissor.qualidade({ resolucao: '1080p', fps: 60, som: true });
    await assentar();
    expect(codificacao(conexoes[0])).toMatchObject({ scaleResolutionDownBy: 1, maxFramerate: 60, maxBitrate: 12_000_000 });
  });

  test('quem chega depois já recebe na qualidade escolhida, mesmo escolhida antes de ir ao ar', async () => {
    const tudo = montar();
    tudo.transmissor.qualidade(q720);
    await tudo.transmissor.iniciar(fonteDeTeste().fonte);
    tudo.transmissor.atualizar([ana]);
    expect(tudo.conexoes[0]?.transceivers[0]?.opcoes.sendEncodings?.[0]).toMatchObject({
      maxBitrate: 4_000_000,
      maxFramerate: 30,
    });
  });
});
