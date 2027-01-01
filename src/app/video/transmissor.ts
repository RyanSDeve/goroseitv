// Quem transmite: uma conexão direta para cada pessoa da plateia, e a oferta é sempre daqui.
import { diferenca } from '../../regras/conexoes';
import type { Dados, Mensagem } from '../../regras/protocolo';
import type { Vendo } from '../../regras/sala';
import { abrirPar, type Par } from './comum';
import type { Fonte } from './fonte';
import { ajustarSdp } from './sdp';

const TETO_BPS = 12_000_000;
const FPS = 60;

export interface OpcoesDoTransmissor {
  enviar: (mensagem: Mensagem) => void;
  criarConexao: () => RTCPeerConnection;
  codecs?: () => RTCRtpCodec[];
  teto?: number; // bits por segundo, por espectador
  aoMudar?: () => void; // saiu do ar
}

interface Envio extends Vendo {
  par: Par;
}

// H.264 primeiro, o perfil High (64) antes dos outros. H.265 fica fora desta fase.
function preferidos(codecs: readonly RTCRtpCodec[]): RTCRtpCodec[] {
  const ordem = ({ mimeType, sdpFmtpLine }: RTCRtpCodec) => {
    if (!/\/h264$/i.test(mimeType)) return 2;
    return /profile-level-id=64/i.test(sdpFmtpLine ?? '') ? 0 : 1;
  };
  return codecs.filter((c) => !/\/h265$/i.test(c.mimeType)).sort((a, b) => ordem(a) - ordem(b));
}

// RN-05: com pouca banda a imagem perde detalhe e não tamanho.
function manterTamanho(sender: RTCRtpSender): void {
  const parametros = sender.getParameters();
  parametros.degradationPreference = 'maintain-resolution';
  sender.setParameters(parametros).catch(() => {});
}

export function criarTransmissor(opcoes: OpcoesDoTransmissor) {
  const { teto = TETO_BPS, codecs = () => RTCRtpSender.getCapabilities('video')?.codecs ?? [] } = opcoes;
  let fonte: Fonte | null = null;
  let propria: MediaStream | null = null;
  let trilha: MediaStreamTrack | null = null;
  let envios: Envio[] = [];

  function fechar(quais: readonly Envio[]): void {
    for (const { par } of quais) par.pc.close();
    envios = envios.filter((envio) => !quais.includes(envio));
  }

  function abrir({ id, conexao }: Vendo, video: MediaStreamTrack): void {
    const par = abrirPar(opcoes.criarConexao(), (dados) =>
      opcoes.enviar({ tipo: 'sinal', para: id, conexao, dados }),
    );
    envios.push({ id, conexao, par });
    const { pc } = par;
    const envio = pc.addTransceiver(video, {
      direction: 'sendonly',
      sendEncodings: [{ maxBitrate: teto, maxFramerate: FPS, priority: 'high', networkPriority: 'high' }],
    });
    try {
      envio.setCodecPreferences(preferidos(codecs()));
    } catch {
      // Um navegador que não aceite a lista segue na ordem dele.
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') manterTamanho(envio.sender);
    };
    par.fazer(async () => {
      await pc.setLocalDescription();
      const sdp = pc.localDescription?.sdp ?? '';
      par.enviar({ descricao: { type: 'offer', sdp } });
    });
  }

  function parar(): void {
    const estava = trilha !== null;
    fonte?.parar();
    fonte = null;
    trilha = null;
    propria = null;
    fechar(envios);
    if (!estava) return;
    opcoes.enviar({ tipo: 'parar' });
    opcoes.aoMudar?.();
  }

  return {
    // Falso quando a pessoa desistiu. Chamada no clique: a janela é pedida antes de qualquer espera.
    async iniciar(nova: Fonte): Promise<boolean> {
      if (fonte) return true;
      fonte = nova;
      let midia: MediaStream;
      try {
        midia = await nova.iniciar();
      } catch (erro) {
        if (fonte === nova) fonte = null;
        const { name } = erro as Error;
        if (name === 'NotAllowedError' || name === 'AbortError') return false;
        throw erro;
      }
      const [video] = midia.getVideoTracks();
      if (fonte !== nova || !video) {
        nova.parar();
        return false;
      }
      trilha = video;
      propria = midia;
      video.contentHint = 'motion';
      // O "Parar de compartilhar" do navegador vale o mesmo que Parar.
      video.addEventListener('ended', () => {
        if (trilha === video) parar();
      });
      opcoes.enviar({ tipo: 'transmitir', som: false });
      return true;
    },
    parar,
    // A cada visão. Sem plateia, nenhuma conexão e nada enviado (RN-04).
    atualizar(plateia: readonly Vendo[]): void {
      const video = trilha;
      const diferentes = diferenca(envios, video ? plateia : []);
      fechar(diferentes.fechar);
      if (video) for (const quem of diferentes.abrir) abrir(quem, video);
    },
    sinal(de: string, conexao: string, dados: Dados): void {
      const par = envios.find((e) => e.id === de && e.conexao === conexao)?.par;
      if (!par) return;
      if ('candidato' in dados) par.candidato(dados.candidato);
      else if (dados.descricao.type === 'answer') {
        const sdp = ajustarSdp(dados.descricao.sdp);
        par.fazer(() => par.aplicar({ type: 'answer', sdp }));
      }
    },
    ativo: (): boolean => trilha !== null,
    midia: (): MediaStream | null => propria,
    envios: () => envios.map(({ id, conexao, par }) => ({ id, conexao, pc: par.pc })),
  };
}
