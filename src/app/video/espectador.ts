// Quem assiste: uma conexão para cada transmissão que está na tela, e só para elas (RN-04).
import type { Dados, Mensagem } from '../../regras/protocolo';
import { abrirPar, type Par } from './comum';

const SEM_QUADRO_MS = 15_000;
const OLHAR_MS = 500;
const ESCONDIDA_MS = 2000;
const NOVAS_TENTATIVAS = 1;

export type EstadoDaVista = 'conectando' | 'vendo' | 'falhou';

export interface OpcoesDoEspectador {
  enviar: (mensagem: Mensagem) => void;
  criarConexao: () => RTCPeerConnection;
  criarMidia?: (trilha: MediaStreamTrack) => MediaStream;
  sortear?: () => string;
  aoMudar?: () => void;
}

interface Aberta {
  id: string;
  conexao: string; // nova a cada tentativa: sinal da anterior não serve
  estado: EstadoDaVista;
  par: Par | null;
  midia: MediaStream | null;
  tentativas: number;
  prazo?: ReturnType<typeof setTimeout>;
  olhar?: ReturnType<typeof setInterval>;
}

async function temQuadro(pc: RTCPeerConnection): Promise<boolean> {
  const relatorio = await pc.getStats();
  return [...relatorio.values()].some((r) => r.type === 'inbound-rtp' && r.kind === 'video' && r.framesDecoded > 0);
}

export function criarEspectador(opcoes: OpcoesDoEspectador) {
  const {
    criarMidia = (trilha) => new MediaStream([trilha]),
    sortear = () => crypto.randomUUID(),
    aoMudar = () => {},
  } = opcoes;
  let abertas: Aberta[] = [];
  let pedida = '[]'; // a última lista mandada; a sala começa com a vazia

  function anunciar(): void {
    const vendo = abertas.flatMap((a) => (a.estado === 'falhou' ? [] : [{ id: a.id, conexao: a.conexao }]));
    const texto = JSON.stringify(vendo);
    if (texto === pedida) return;
    pedida = texto;
    opcoes.enviar({ tipo: 'assistir', vendo });
  }

  function fechar(aberta: Aberta): void {
    clearTimeout(aberta.prazo);
    clearInterval(aberta.olhar);
    aberta.par?.pc.close();
    aberta.par = null;
    aberta.midia = null;
  }

  function abrir(aberta: Aberta): void {
    const conexao = sortear();
    const par = abrirPar(opcoes.criarConexao(), (dados) =>
      opcoes.enviar({ tipo: 'sinal', para: aberta.id, conexao, dados }),
    );
    const { pc } = par;
    Object.assign(aberta, { conexao, par, estado: 'conectando' });
    const atual = () => aberta.par === par;
    pc.ontrack = ({ track }) => {
      if (!atual()) return;
      aberta.midia = criarMidia(track);
      aoMudar();
    };
    pc.onconnectionstatechange = () => {
      if (atual() && pc.connectionState === 'failed') falhar(aberta);
    };
    // Conectar não basta: o que vale é o primeiro quadro na mão.
    aberta.prazo = setTimeout(() => falhar(aberta), SEM_QUADRO_MS);
    aberta.olhar = setInterval(async () => {
      const chegou = await temQuadro(pc).catch(() => false);
      if (!chegou || !atual()) return;
      clearTimeout(aberta.prazo);
      clearInterval(aberta.olhar);
      aberta.estado = 'vendo';
      aberta.tentativas = 0;
      aoMudar();
    }, OLHAR_MS);
  }

  // Tenta sozinho uma vez; depois fica o botão.
  function falhar(aberta: Aberta): void {
    fechar(aberta);
    if (aberta.tentativas < NOVAS_TENTATIVAS) {
      aberta.tentativas += 1;
      abrir(aberta);
    } else aberta.estado = 'falhou';
    anunciar();
    aoMudar();
  }

  return {
    // As transmissões que estão na tela. O que já está aberto continua como está.
    pedir(ids: readonly string[]): void {
      for (const aberta of abertas) if (!ids.includes(aberta.id)) fechar(aberta);
      abertas = ids.map((id) => {
        const antes = abertas.find((a) => a.id === id);
        if (antes) return antes;
        const nova: Aberta = { id, conexao: '', estado: 'conectando', par: null, midia: null, tentativas: 0 };
        abrir(nova);
        return nova;
      });
      anunciar();
    },
    // A ligação com a sala caiu e voltou: o que foi mandado nesse meio tempo se perdeu.
    reanunciar(): void {
      pedida = '';
      anunciar();
    },
    tentarDeNovo(id: string): void {
      const aberta = abertas.find((a) => a.id === id);
      if (aberta?.estado !== 'falhou') return;
      aberta.tentativas = 0;
      abrir(aberta);
      anunciar();
      aoMudar();
    },
    sinal(de: string, conexao: string, dados: Dados): void {
      const par = abertas.find((a) => a.id === de && a.conexao === conexao)?.par;
      if (!par) return;
      if ('candidato' in dados) par.candidato(dados.candidato);
      else if (dados.descricao.type === 'offer') {
        const { sdp } = dados.descricao;
        par.fazer(async () => {
          await par.aplicar({ type: 'offer', sdp });
          await par.pc.setLocalDescription(await par.pc.createAnswer());
          par.enviar({ descricao: { type: 'answer', sdp: par.pc.localDescription?.sdp ?? '' } });
        });
      }
    },
    // A sala esqueceu o pedido (volta com id novo, ou fila): fecha tudo sem avisar.
    esquecer(): void {
      for (const aberta of abertas) fechar(aberta);
      abertas = [];
      pedida = '[]';
    },
    vistas: () =>
      abertas.map(({ id, conexao, estado, midia, par }) => ({ id, conexao, estado, midia, pc: par?.pc ?? null })),
  };
}

// Uma olhada rápida em outra aba não conta: só depois de 2 s escondida. Voltar vale na hora.
export function aoEsconder(documento: Document, mudou: (escondida: boolean) => void): void {
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let avisada = false;
  const olhar = () => {
    clearTimeout(prazo);
    if (documento.visibilityState === 'hidden') {
      if (!avisada) {
        prazo = setTimeout(() => {
          avisada = true;
          mudou(true);
        }, ESCONDIDA_MS);
      }
    } else if (avisada) {
      avisada = false;
      mudou(false);
    }
  };
  documento.addEventListener('visibilitychange', olhar);
  olhar();
}
