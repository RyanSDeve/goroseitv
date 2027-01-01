// Uma RTCPeerConnection de mentira para os testes: só guarda o que foi feito com ela.
export class ConexaoDeTeste {
  connectionState: RTCPeerConnectionState = 'new';
  signalingState: RTCSignalingState = 'stable';
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp?: string } | null = null;
  candidatos: string[] = [];
  resposta = 'resposta'; // o SDP que o createAnswer devolve
  transceivers: Transceptor[] = [];
  quadros = 0; // o que o getStats diz que já foi decodificado
  relatorio: Record<string, unknown>[] | null = null; // no lugar dele, o que o teste quiser
  onicecandidate: ((e: { candidate: { toJSON(): object } | null }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ontrack: ((e: { track: unknown }) => void) | null = null;

  addTransceiver(trilha: unknown, opcoes: RTCRtpTransceiverInit) {
    const transceptor = new Transceptor(trilha, opcoes);
    this.transceivers.push(transceptor);
    return transceptor;
  }
  async setLocalDescription(descricao?: { type: string; sdp: string }) {
    this.localDescription = descricao ?? { type: 'offer', sdp: 'oferta' };
  }
  async createAnswer() {
    return { type: 'answer', sdp: this.resposta };
  }
  async setRemoteDescription(descricao: { type: string; sdp?: string }) {
    this.remoteDescription = descricao;
  }
  async addIceCandidate({ candidate }: { candidate: string }) {
    if (!this.remoteDescription) throw new Error('candidato antes da descrição');
    this.candidatos.push(candidate);
  }
  async getStats(): Promise<Map<string, object>> {
    if (this.relatorio) return new Map(this.relatorio.map((r, i) => [String(r.id ?? i), r]));
    return new Map([['v', { type: 'inbound-rtp', kind: 'video', framesDecoded: this.quadros }]]);
  }
  close() {
    this.signalingState = 'closed';
    this.connectionState = 'closed';
  }
  mudar(estado: RTCPeerConnectionState) {
    this.connectionState = estado;
    this.onconnectionstatechange?.();
  }
  achar(candidate: string) {
    this.onicecandidate?.({ candidate: { toJSON: () => ({ candidate, sdpMid: '0', sdpMLineIndex: 0 }) } });
  }
}

class Transceptor {
  codecs: { mimeType: string; sdpFmtpLine?: string }[] = [];
  trocas: unknown[] = []; // o que o replaceTrack recebeu
  parametros: Record<string, unknown> = { encodings: [{}] };
  constructor(
    readonly trilha: unknown,
    readonly opcoes: RTCRtpTransceiverInit,
  ) {}
  setCodecPreferences(codecs: { mimeType: string; sdpFmtpLine?: string }[]) {
    this.codecs = codecs;
  }
  sender = {
    getParameters: () => ({ ...this.parametros }),
    replaceTrack: async (nova: unknown) => {
      this.trocas.push(nova);
    },
    setParameters: async (novos: Record<string, unknown>) => {
      this.parametros = novos;
    },
  };
}

// Deixa as filas de promessas andarem.
export const assentar = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
