import { describe, expect, test, vi } from 'vitest';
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

function fonteDeTeste() {
  const trilha = Object.assign(new EventTarget(), { contentHint: '' });
  const midia = { getVideoTracks: () => [trilha] } as unknown as MediaStream;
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
