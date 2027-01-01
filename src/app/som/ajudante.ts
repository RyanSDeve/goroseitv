// A página falando com o ajudante, só nesta máquina. O que chega dele é dado de fora: tudo é conferido.
// Para ele vão só os textos exatos de `Comando` e `parar`.
import filaUrl from './fila.worklet.ts?worker&url';
import type { Comando } from './origem';

export const PORTA = import.meta.env.MODE === 'demo' ? 47614 : 47613; // no demo, a do ajudante de prova

const ESPERAS_S = [1, 2, 4, 8, 10];
const OLA_MS = 3000;
const ABERTO = 1;
const TEXTO_MAXIMO = 1024;
const SOM_MAXIMO = 65_536; // bytes: um terço de segundo

type EstadoDoSom = 'ligado' | 'parado' | 'recusado';

export type DoAjudante =
  | { tipo: 'ola'; versao: number }
  | { tipo: 'som'; estado: EstadoDoSom }
  | { tipo: 'janela'; minimizada: boolean };

export function lerDoAjudante(texto: string): DoAjudante | null {
  if (texto.length > TEXTO_MAXIMO) return null;
  let lido: unknown;
  try {
    lido = JSON.parse(texto);
  } catch {
    return null;
  }
  const { tipo, versao, estado, minimizada } = (lido ?? {}) as Record<string, unknown>;
  if (tipo === 'ola') {
    return typeof versao === 'number' && Number.isSafeInteger(versao) && versao >= 1 ? { tipo, versao } : null;
  }
  if (tipo === 'som') {
    return estado === 'ligado' || estado === 'parado' || estado === 'recusado' ? { tipo, estado } : null;
  }
  return tipo === 'janela' && typeof minimizada === 'boolean' ? { tipo, minimizada } : null;
}

// PCM 16 bits estéreo: quadros inteiros de 4 bytes.
const ehSom = (dado: unknown): dado is ArrayBuffer =>
  dado instanceof ArrayBuffer && dado.byteLength > 0 && dado.byteLength <= SOM_MAXIMO && dado.byteLength % 4 === 0;

export interface Soquete {
  readonly readyState: number;
  binaryType: BinaryType;
  send(texto: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((evento: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
}

export const abrirSoquete = (): Soquete => new WebSocket(`ws://127.0.0.1:${PORTA}/v1`) as unknown as Soquete;

// Só com a permissão já dada a página procura sozinha: quem só assiste não vê pedido nenhum.
export async function comPermissao(permissoes: Permissions = navigator.permissions): Promise<boolean> {
  try {
    const { state } = await permissoes.query({ name: 'loopback-network' as PermissionName });
    return state === 'granted';
  } catch {
    return false;
  }
}

export interface Estado {
  ligado: boolean; // respondeu o olá
  versao?: number;
  som: EstadoDoSom;
  minimizada?: boolean;
}

export interface Opcoes {
  abrir: () => Soquete;
  permitido: () => Promise<boolean>;
  aoMudar: (estado: Estado) => void;
  aoSom: (pcm: ArrayBuffer) => void;
}

const FORA: Estado = { ligado: false, som: 'parado' };

export function criarAjudante(opcoes: Opcoes) {
  let socket: Soquete | null = null;
  let comando: Comando | null = null; // o som que se quer; com ele, a queda é insistida
  let estado: Estado = FORA;
  let tentativas = 0;
  let volta: ReturnType<typeof setTimeout> | undefined;
  let semOla: ReturnType<typeof setTimeout> | undefined;

  function mudar(novo: Estado): void {
    estado = novo;
    opcoes.aoMudar(novo);
  }

  const enviar = (texto: Comando | 'parar') => {
    if (socket?.readyState === ABERTO) socket.send(texto);
  };

  function soltar(): void {
    clearTimeout(semOla);
    const atual = socket;
    socket = null;
    atual?.close();
  }

  function caiu(): void {
    soltar();
    if (estado !== FORA) mudar(FORA);
    if (comando === null) return;
    const espera = ESPERAS_S[Math.min(tentativas, ESPERAS_S.length - 1)] as number;
    tentativas += 1;
    clearTimeout(volta);
    volta = setTimeout(ligar, espera * 1000);
  }

  function receber(dado: unknown): void {
    if (typeof dado !== 'string') {
      if (estado.som === 'ligado' && ehSom(dado)) opcoes.aoSom(dado);
      return;
    }
    const mensagem = lerDoAjudante(dado);
    if (!mensagem) return;
    if (mensagem.tipo === 'ola') {
      if (estado.ligado) return;
      clearTimeout(semOla);
      tentativas = 0;
      mudar({ ligado: true, versao: mensagem.versao, som: 'parado' });
      if (comando) enviar(comando);
    } else if (!estado.ligado) return;
    else if (mensagem.tipo === 'janela') mudar({ ...estado, minimizada: mensagem.minimizada });
    // Som que ninguém pediu não é ligado.
    else if (comando !== null) mudar({ ...estado, som: mensagem.estado });
  }

  function ligar(): void {
    clearTimeout(volta);
    if (socket) return;
    let novo: Soquete;
    try {
      novo = opcoes.abrir();
    } catch {
      caiu(); // o navegador recusou abrir
      return;
    }
    socket = novo;
    novo.binaryType = 'arraybuffer';
    novo.onopen = () => {
      if (socket !== novo) return;
      semOla = setTimeout(caiu, OLA_MS);
    };
    novo.onmessage = ({ data }) => {
      if (socket === novo) receber(data);
    };
    novo.onclose = () => {
      if (socket === novo) caiu();
    };
  }

  return {
    // Ao abrir a página.
    async procurar(): Promise<void> {
      if (await opcoes.permitido()) ligar();
    },
    // Num clique: é aqui que o navegador pode pedir a permissão.
    ligar,
    pedir(novo: Comando): void {
      comando = novo;
      if (!estado.ligado) {
        ligar();
        return;
      }
      // Até o ajudante confirmar, o que chega ainda é do som de antes.
      mudar({ ...estado, som: 'parado', minimizada: undefined });
      enviar(novo);
    },
    parar(): void {
      comando = null;
      tentativas = 0;
      clearTimeout(volta);
      if (estado.ligado) enviar('parar');
      soltar();
      if (estado !== FORA) mudar(FORA);
    },
    estado: (): Estado => estado,
  };
}

// O PCM vira uma faixa de áudio, que vai na conexão como a da captura.
export async function criarSaida(contexto: AudioContext) {
  await contexto.audioWorklet.addModule(filaUrl);
  const no = new AudioWorkletNode(contexto, 'fila', { numberOfInputs: 0, outputChannelCount: [2] });
  const destino = contexto.createMediaStreamDestination();
  no.connect(destino);
  await contexto.resume();
  const [faixa] = destino.stream.getAudioTracks() as [MediaStreamTrack];
  return {
    faixa,
    tocar: (pcm: ArrayBuffer) => no.port.postMessage(pcm, [pcm]),
    fechar(): void {
      faixa.stop();
      contexto.close().catch(() => {});
    },
  };
}
