import { describe, expect, test } from 'vitest';
import { abrirPar, configuracao } from './comum';
import { assentar, ConexaoDeTeste } from './conexao-de-teste';

const nova = () => {
  const pc = new ConexaoDeTeste();
  const enviados: object[] = [];
  return { pc, enviados, par: abrirPar(pc as unknown as RTCPeerConnection, (dados) => enviados.push(dados)) };
};

describe('o que os dois lados do vídeo usam', () => {
  test('no site, STUN; no demo, nenhum servidor', () => {
    expect(configuracao(false)).toEqual({
      iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
      bundlePolicy: 'max-bundle',
    });
    expect(configuracao(true)).toEqual({ iceServers: [], bundlePolicy: 'max-bundle' });
  });

  test('o candidato achado aqui vai para o outro lado, e o fim da busca não', () => {
    const { pc, enviados } = nova();
    pc.achar('c1');
    pc.onicecandidate?.({ candidate: null });
    expect(enviados).toEqual([{ candidato: { candidate: 'c1', sdpMid: '0', sdpMLineIndex: 0 } }]);
  });

  test('candidato que chega antes da descrição não se perde', async () => {
    const { pc, par } = nova();
    par.candidato({ candidate: 'cedo' });
    await assentar();
    expect(pc.candidatos).toEqual([]);

    par.fazer(() => par.aplicar({ type: 'offer', sdp: 'o' }));
    par.candidato({ candidate: 'depois' });
    await assentar();
    expect(pc.candidatos).toEqual(['cedo', 'depois']);
  });

  test('uma tarefa que falha não trava a fila, e conexão fechada não faz mais nada', async () => {
    const { pc, par } = nova();
    const feitas: string[] = [];
    par.fazer(() => Promise.reject(new Error('corrida ao fechar')));
    par.fazer(async () => feitas.push('segunda'));
    await assentar();
    pc.close();
    par.fazer(async () => feitas.push('terceira'));
    await assentar();
    expect(feitas).toEqual(['segunda']);
  });
});
