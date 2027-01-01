// Quem transmite: uma conexão direta para cada pessoa da plateia, e a oferta é sempre daqui.
import { dividir, iniciar as iniciarBanda, mudarTeto } from '../../regras/banda';
import { diferenca } from '../../regras/conexoes';
import type { Dados, Mensagem } from '../../regras/protocolo';
import { PADRAO, type Qualidade, tetoDe } from '../../regras/qualidade';
import type { Vendo } from '../../regras/sala';
import { abrirPar, type Par } from './comum';
import { type Fonte, restricoes, tamanhoDe } from './fonte';
import { type Anterior, medirEnvio } from './medida';
import { ajustarSdp, somEstereo } from './sdp';

const LER_MS = 2000;
const AVISAR_MS = 5000; // RN-15: o aviso só quando a internet fraca dura

export interface OpcoesDoTransmissor {
  enviar: (mensagem: Mensagem) => void;
  criarConexao: () => RTCPeerConnection;
  codecs?: () => RTCRtpCodec[];
  teto?: number; // bits por segundo, por espectador; sem isto, o da qualidade
  aoMudar?: () => void; // saiu do ar, ou o aviso de internet fraca mudou
}

interface Envio extends Vendo {
  par: Par;
  sender: RTCRtpSender;
  senderDoSom: RTCRtpSender;
  teto: number; // o que está aplicado
  escala: number; // quanto o envio reduz a imagem, quando a captura não obedece
  anterior?: Anterior;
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
function ajustarEnvio(sender: RTCRtpSender, mudar: RTCRtpEncodingParameters): Promise<void> {
  const parametros = sender.getParameters();
  parametros.degradationPreference = 'maintain-resolution';
  const [codificacao] = parametros.encodings ?? [];
  if (codificacao) Object.assign(codificacao, mudar);
  return sender.setParameters(parametros);
}

export function criarTransmissor(opcoes: OpcoesDoTransmissor) {
  const { codecs = () => RTCRtpSender.getCapabilities('video')?.codecs ?? [] } = opcoes;
  let qualidade: Qualidade = PADRAO;
  const tetoAtual = () => opcoes.teto ?? tetoDe(qualidade);
  let fonte: Fonte | null = null;
  let propria: MediaStream | null = null;
  let trilha: MediaStreamTrack | null = null;
  let somAtual: MediaStreamTrack | null = null;
  let envios: Envio[] = [];
  let banda = iniciarBanda(tetoAtual());
  let relogio: ReturnType<typeof setInterval> | undefined;
  let lendo = false;
  let fracaDesde: number | null = null;
  let avisando = false;

  function escala(): number {
    const alvo = tamanhoDe(qualidade);
    const { width, height } = trilha?.getSettings?.() ?? {};
    return alvo && width && height ? Math.max(1, width / alvo[0], height / alvo[1]) : 1;
  }

  // Leva a cada envio o que a qualidade pede agora.
  function aplicar(envio: Envio, maxBitrate?: number): void {
    envio.escala = escala();
    const mudar = { maxFramerate: qualidade.fps, scaleResolutionDownBy: envio.escala };
    ajustarEnvio(envio.sender, maxBitrate === undefined ? mudar : { ...mudar, maxBitrate }).catch(() => {
      envio.escala = 0; // tenta de novo na próxima leitura
      if (maxBitrate !== undefined) envio.teto = 0;
    });
  }

  function avisar(fraca: boolean, agora: number): void {
    fracaDesde = fraca ? (fracaDesde ?? agora) : null;
    const deve = fracaDesde !== null && agora - fracaDesde >= AVISAR_MS;
    if (deve === avisando) return;
    avisando = deve;
    opcoes.aoMudar?.();
  }

  // O bitrate é automático: mede o que sai para cada um e divide o upload (RN-15).
  async function ler(): Promise<void> {
    if (lendo) return;
    lendo = true;
    const desta = relogio;
    const ligados = envios.filter((envio) => envio.par.pc.connectionState === 'connected');
    const relatorios = await Promise.all(ligados.map(({ par }) => par.pc.getStats().catch(() => null)));
    lendo = false;
    if (relogio !== desta) return; // a plateia acabou enquanto lia
    const agora = Date.now();
    const medidas = ligados.map((envio, i) => {
      const relatorio = relatorios[i];
      if (!relatorio) return { id: envio.id };
      const { medida, anterior } = medirEnvio(envio.id, relatorio, envio.anterior, agora);
      envio.anterior = anterior;
      return medida;
    });
    const resposta = dividir(banda, medidas, agora);
    banda = resposta.estado;
    for (const envio of ligados) {
      if (!envios.includes(envio)) continue;
      const novo = resposta.tetos[envio.id] ?? envio.teto;
      // A captura pode mudar de tamanho depois do pedido, ou a janela mudar sozinha.
      if (novo === envio.teto && escala() === envio.escala) continue;
      envio.teto = novo;
      aplicar(envio, novo);
    }
    avisar(resposta.fraca, agora);
  }

  // Só há o que medir com plateia.
  function vigiar(): void {
    if (envios.length) {
      relogio ??= setInterval(ler, LER_MS);
      return;
    }
    clearInterval(relogio);
    relogio = undefined;
    banda = dividir(banda, [], Date.now()).estado;
    fracaDesde = null;
    avisando = false;
  }

  function fechar(quais: readonly Envio[]): void {
    for (const { par } of quais) par.pc.close();
    envios = envios.filter((envio) => !quais.includes(envio));
  }

  function abrir({ id, conexao }: Vendo, video: MediaStreamTrack): void {
    const par = abrirPar(opcoes.criarConexao(), (dados) =>
      opcoes.enviar({ tipo: 'sinal', para: id, conexao, dados }),
    );
    const { pc } = par;
    const envio = pc.addTransceiver(video, {
      direction: 'sendonly',
      sendEncodings: [
        {
          maxBitrate: tetoAtual(),
          maxFramerate: qualidade.fps,
          scaleResolutionDownBy: escala(),
          priority: 'high',
          networkPriority: 'high',
        },
      ],
    });
    // Toda conexão nasce com o lugar do som, mesmo vazio: ligar depois não pede nova oferta.
    const som = pc.addTransceiver(somAtual ?? 'audio', { direction: 'sendonly' });
    const novo: Envio = {
      id,
      conexao,
      par,
      sender: envio.sender,
      senderDoSom: som.sender,
      teto: tetoAtual(),
      escala: escala(),
    };
    envios.push(novo);
    try {
      envio.setCodecPreferences(preferidos(codecs()));
    } catch {
      // Um navegador que não aceite a lista segue na ordem dele.
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') aplicar(novo);
    };
    par.fazer(async () => {
      await pc.setLocalDescription();
      const sdp = pc.localDescription?.sdp ?? '';
      par.enviar({ descricao: { type: 'offer', sdp } });
    });
  }

  // A faixa que acaba (o programa fechou, o ajudante sumiu) vira "sem som"; a imagem segue.
  function guardarSom(nova: MediaStreamTrack | null): void {
    somAtual = nova;
    nova?.addEventListener('ended', () => {
      if (somAtual === nova) mudarSom(null);
    });
  }

  function mudarSom(nova: MediaStreamTrack | null): void {
    if (!trilha || nova === somAtual) return;
    const tinha = somAtual !== null;
    guardarSom(nova);
    for (const { senderDoSom } of envios) senderDoSom.replaceTrack(nova).catch(() => {});
    if (tinha !== (nova !== null)) opcoes.enviar({ tipo: 'transmitir', som: nova !== null });
  }

  function parar(): void {
    const estava = trilha !== null;
    fonte?.parar();
    fonte = null;
    trilha = null;
    somAtual = null;
    propria = null;
    fechar(envios);
    vigiar();
    banda = iniciarBanda(tetoAtual());
    if (!estava) return;
    opcoes.enviar({ tipo: 'parar' });
    opcoes.aoMudar?.();
  }

  // Vale já: sem nova conexão nem nova oferta.
  function mudarQualidade(nova: Qualidade): void {
    const antes = tetoAtual();
    qualidade = nova;
    const teto = tetoAtual();
    const apertado = banda.orcamento !== null;
    if (teto !== antes) banda = mudarTeto(banda, teto);
    for (const envio of envios) {
      // A estimativa do Chrome ainda vai subir: até assentar, não conta contra o teto novo.
      if (teto > antes) envio.anterior = undefined;
      envio.teto = apertado ? Math.min(envio.teto, teto) : teto;
    }
    const video = trilha;
    if (!video) return;
    // A captura que não obedece fica do tamanho que está, e o envio reduz.
    Promise.resolve(video.applyConstraints?.(restricoes(qualidade)))
      .catch(() => {})
      .then(() => {
        for (const envio of envios) aplicar(envio, envio.teto);
      });
  }

  return {
    qualidade: mudarQualidade,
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
      guardarSom(midia.getAudioTracks()[0] ?? null);
      opcoes.enviar({ tipo: 'transmitir', som: somAtual !== null });
      return true;
    },
    parar,
    // A cada visão. Sem plateia, nenhuma conexão e nada enviado (RN-04).
    atualizar(plateia: readonly Vendo[]): void {
      const video = trilha;
      const diferentes = diferenca(envios, video ? plateia : []);
      fechar(diferentes.fechar);
      if (video) for (const quem of diferentes.abrir) abrir(quem, video);
      vigiar();
    },
    sinal(de: string, conexao: string, dados: Dados): void {
      const par = envios.find((e) => e.id === de && e.conexao === conexao)?.par;
      if (!par) return;
      if ('candidato' in dados) par.candidato(dados.candidato);
      else if (dados.descricao.type === 'answer') {
        const sdp = somEstereo(ajustarSdp(dados.descricao.sdp));
        par.fazer(() => par.aplicar({ type: 'answer', sdp }));
      }
    },
    ativo: (): boolean => trilha !== null,
    // Liga, troca ou desliga o som de quem já está no ar.
    som: mudarSom,
    comSom: (): boolean => somAtual !== null,
    fraca: (): boolean => avisando,
    midia: (): MediaStream | null => propria,
    envios: () => envios.map(({ id, conexao, par }) => ({ id, conexao, pc: par.pc })),
  };
}
