// Página de apoio da prova do vídeo: a ligação e o vídeo de verdade, sem as telas, que vêm no bloco 7.
// `?apoio=Kaio&falso=moba` e, para apertar a banda, `&teto=300` (kbps por espectador).
import { conectar } from '../rede/conectar';
import { criarConexao } from '../video/comum';
import { criarVideo } from '../video/video';
import { ehJogo, fonteFalsa } from './fonte-falsa';

async function numeros(pc: RTCPeerConnection, tipo: 'inbound-rtp' | 'outbound-rtp') {
  const relatorio = await pc.getStats();
  const todos = [...relatorio.values()];
  const video = todos.find((r) => r.type === tipo && r.kind === 'video');
  const codec = todos.find((r) => r.id === video?.codecId);
  return { video, codec: codec && `${codec.mimeType} ${codec.sdpFmtpLine ?? ''}`.trim() };
}

export function abrirApoio(raiz: HTMLElement, endereco: string): boolean {
  const pedido = new URLSearchParams(endereco);
  const apelido = pedido.get('apoio');
  if (!apelido) return false;
  const jogo = pedido.get('falso');
  const teto = Number(pedido.get('teto')) * 1000 || undefined;
  let eu: string | null = null;

  const telas = new Map<string, HTMLVideoElement>();
  function desenhar(): void {
    const vistas = video.vistas();
    for (const [id, tela] of telas) {
      if (vistas.some((v) => v.id === id)) continue;
      tela.remove();
      telas.delete(id);
    }
    for (const { id, midia } of vistas) {
      let tela = telas.get(id);
      if (!tela) {
        tela = document.createElement('video');
        Object.assign(tela, { autoplay: true, muted: true, playsInline: true, width: 320 });
        tela.dataset.id = id;
        telas.set(id, tela);
        raiz.append(tela);
      }
      if (tela.srcObject !== midia) tela.srcObject = midia;
    }
  }

  const video = criarVideo({
    enviar: (mensagem) => ligacao.enviar(mensagem),
    criarConexao,
    documento: document,
    teto,
    aoMudar: desenhar,
  });
  const ligacao = conectar({
    apelido,
    aoMensagem: (mensagem) => {
      if (mensagem.tipo === 'sala') eu = mensagem.visao.voce.id;
      video.mensagem(mensagem);
    },
    aoEstado: () => {},
    transmitindo: video.transmitindo,
    comSom: video.comSom,
    aoVoltar: video.reanunciar,
  });

  const prova = {
    transmitir: () => (ehJogo(jogo) ? video.transmitir(fonteFalsa(jogo)) : Promise.resolve(false)),
    parar: video.parar,
    semSom: () => video.som(null),
    junto: video.junto,
    async estado() {
      const vistas = video.vistas().map(async ({ id, estado, pc }) => {
        const r = pc && (await numeros(pc, 'inbound-rtp')).video;
        return {
          id,
          estado,
          largura: r?.frameWidth,
          altura: r?.frameHeight,
          quadros: r?.framesDecoded,
          bytes: r?.bytesReceived,
        };
      });
      const envios = video.envios().map(async ({ id, pc }) => {
        const { video: r, codec } = await numeros(pc, 'outbound-rtp');
        const preferencia = pc.getSenders()[0]?.getParameters().degradationPreference;
        return { id, estado: pc.connectionState, bytes: r?.bytesSent, codec, preferencia };
      });
      return {
        eu,
        transmissoes: video.transmissoes().map((t) => t.id),
        vistas: await Promise.all(vistas),
        envios: await Promise.all(envios),
      };
    },
  };
  Object.assign(window, { __prova: prova });
  return true;
}
