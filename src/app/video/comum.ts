// O que os dois lados do vídeo usam: como a conexão nasce e como os sinais dela são tratados em fila.
import type { Candidato, Dados } from '../../regras/protocolo';

const STUN = 'stun:stun.cloudflare.com:3478';

// O demo fica só nesta máquina: sem servidor nenhum.
export const configuracao = (demo: boolean): RTCConfiguration => ({
  iceServers: demo ? [] : [{ urls: STUN }],
  bundlePolicy: 'max-bundle',
});

export const criarConexao = (): RTCPeerConnection =>
  new RTCPeerConnection(configuracao(import.meta.env.MODE === 'demo'));

export type Par = ReturnType<typeof abrirPar>;

export function abrirPar(pc: RTCPeerConnection, enviar: (dados: Dados) => void) {
  let fila: Promise<unknown> = Promise.resolve();
  let descrita = false;
  const espera: Candidato[] = [];
  const guardar = (candidato: Candidato) => pc.addIceCandidate(candidato).catch(() => {});

  // Falha aqui é corrida ao fechar; conexão que não vinga é percebida por quem assiste.
  const fazer = (tarefa: () => Promise<unknown>) => {
    fila = fila.then(() => (pc.signalingState === 'closed' ? undefined : tarefa())).catch(() => {});
  };

  pc.onicecandidate = ({ candidate }) => {
    if (candidate) enviar({ candidato: candidate.toJSON() as Candidato });
  };

  return {
    pc,
    enviar,
    fazer,
    // Chamada de dentro de uma tarefa da fila. Depois da descrição entra o que chegou antes dela.
    async aplicar(descricao: RTCSessionDescriptionInit) {
      await pc.setRemoteDescription(descricao);
      descrita = true;
      for (const candidato of espera.splice(0)) await guardar(candidato);
    },
    candidato(candidato: Candidato) {
      fazer(async () => {
        if (descrita) await guardar(candidato);
        else espera.push(candidato);
      });
    },
  };
}
