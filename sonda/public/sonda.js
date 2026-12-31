const $ = (id) => document.getElementById(id);
const chave = new URLSearchParams(location.hash.slice(1)).get('k') ?? '';
if (location.search.includes('teste')) $('rotuloFonte').hidden = false;
const aviso = (t) => { $('aviso').textContent = t; };

const navegador = navigator.userAgent.match(/(Firefox|OPR|Edg|Chrome|Safari)\/\d+/g)?.at(-1) ?? 'outro';
const anotar = (linha) => fetch('/api/log', { method: 'POST', headers: { 'x-chave': chave }, body: JSON.stringify({ ...linha, navegador }) }).catch(() => {});

// Uma conexão de sinais por aba. Volta sozinha se cair; o vídeo já aberto não depende dela.
function sinais(papel, aoReceber) {
  let ws;
  let fechou = false;
  const abrir = () => {
    ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/ws');
    ws.onopen = () => ws.send(JSON.stringify({ tipo: 'entrar', chave, papel }));
    ws.onmessage = (e) => aoReceber(JSON.parse(e.data));
    ws.onclose = (e) => {
      if (fechou) return;
      if (e.code === 1008) return aviso('Erro: ' + e.reason);
      setTimeout(abrir, 2000);
    };
  };
  abrir();
  return {
    enviar: (dados, para) => ws.readyState === 1 && ws.send(JSON.stringify({ tipo: 'sinal', para, dados })),
    fechar: () => { fechou = true; ws.close(); },
  };
}

const novaConexao = () => new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
  bundlePolicy: 'max-bundle',
});

// O WebRTC começa em ~300 kbps e sobe devagar; isto faz o Chrome partir perto do alvo. Som em estéreo.
function ajustarSdp(sdp, kbps) {
  const linhas = sdp.split('\r\n');
  const video = new Set();
  const opus = new Set();
  for (const l of linhas) {
    const m = l.match(/^a=rtpmap:(\d+) (H264|H265|VP9|AV1|opus)\//i);
    if (m) (m[2].toLowerCase() === 'opus' ? opus : video).add(m[1]);
  }
  return linhas.map((l) => {
    const m = l.match(/^a=fmtp:(\d+) /);
    if (!m) return l;
    if (opus.has(m[1])) return `${l};stereo=1;sprop-stereo=1;maxaveragebitrate=192000`;
    if (kbps && video.has(m[1])) return `${l};x-google-start-bitrate=${kbps}`;
    return l;
  }).join('\r\n');
}

function fonteDeTeste() {
  const c = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 });
  const g = c.getContext('2d');
  const desenhar = () => {
    const t = performance.now();
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `hsl(${(i * 37 + t / 20) % 360} 80% 50%)`;
      g.fillRect((i * 193 + t / 2) % 1920, (i * 97 + t / 5) % 1080, 160, 90);
    }
  };
  setInterval(desenhar, 1000 / 60);
  return c.captureStream(60);
}

async function capturar() {
  if ($('fonte').value === 'teste') return fonteDeTeste();
  const som = $('som').value;
  return navigator.mediaDevices.getDisplayMedia({
    video: { width: { ideal: 1920, max: 1920 }, height: { ideal: 1080, max: 1080 }, frameRate: { ideal: 60, max: 60 } },
    audio: som === 'nao' ? false : { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 2 },
    systemAudio: som === 'nao' ? 'exclude' : 'include',
    windowAudio: som === 'nao' ? 'exclude' : som,
    selfBrowserSurface: 'exclude',
  });
}

async function transmitir() {
  const midia = await capturar();
  const [video] = midia.getVideoTracks();
  const [audio] = midia.getAudioTracks();
  video.contentHint = 'motion';

  const mbps = Number($('mbps').value);
  const codec = $('codec').value;
  const todos = RTCRtpSender.getCapabilities('video').codecs;
  const nome = (c) => c.mimeType.split('/')[1].toUpperCase();
  const de = (n) => todos.filter((c) => nome(c) === n);
  const alvo = de(codec);
  if (!alvo.length) throw new Error(`este navegador não transmite em ${codec}`);
  // No H.264, o perfil High (64) comprime melhor que o Baseline (42).
  const high = (c) => /profile-level-id=64/.test(c.sdpFmtpLine ?? '');
  const h264 = de('H264').sort((a, b) => high(b) - high(a));
  // Quem não recebe o codec escolhido cai para H.264, sem afetar os outros.
  const preferencia = [...(codec === 'H264' ? [] : alvo), ...h264, ...todos.filter((c) => ['RTX', 'RED', 'ULPFEC'].includes(nome(c)))];
  const { powerEfficient } = await navigator.mediaCapabilities.encodingInfo({
    type: 'webrtc',
    video: { contentType: `${alvo[0].mimeType};${alvo[0].sdpFmtpLine}`, width: 1920, height: 1080, bitrate: mbps * 1e6, framerate: 60 },
  }).catch(() => ({}));
  const captura = video.getSettings();
  const extra = {
    papel: 'transmite', sessao: crypto.randomUUID().slice(0, 6), codecPedido: codec, mbps,
    superficie: captura.displaySurface, encoderEficiente: powerEfficient ?? null, somPedido: $('som').value, som: audio?.label ?? null,
  };
  const conexoes = new Map();
  const status = () => aviso(`Transmitindo para ${[...conexoes.values()].filter((c) => c.pc.connectionState === 'connected').length} pessoa(s). ${audio ? 'Com som: ' + audio.label : 'SEM SOM'}. Pode voltar ao jogo.`);
  const largar = (id) => {
    const c = conexoes.get(id);
    if (!c) return;
    clearInterval(c.medir);
    c.pc.close();
    conexoes.delete(id);
    status();
  };

  async function oferecer(id) {
    largar(id);
    const pc = novaConexao();
    const c = { pc, medir: null };
    conexoes.set(id, c);
    const tv = pc.addTransceiver(video, {
      direction: 'sendonly',
      sendEncodings: [{ maxBitrate: mbps * 1e6, maxFramerate: 60, priority: 'high', networkPriority: 'high' }],
    });
    tv.setCodecPreferences(preferencia);
    if (audio) pc.addTransceiver(audio, { direction: 'sendonly' });
    pc.onicecandidate = (e) => e.candidate && canal.enviar({ candidato: e.candidate }, id);
    pc.onconnectionstatechange = () => {
      status();
      if (pc.connectionState === 'connected' && !c.medir) {
        const p = tv.sender.getParameters();
        // 'maintain-framerate' derruba a resolução na subida do bitrate e ela não volta.
        p.degradationPreference = 'maintain-resolution';
        tv.sender.setParameters(p).catch(() => {});
        c.medir = medidor(pc, { ...extra, quem: id }, c);
      }
      if (pc.connectionState === 'failed') {
        anotar({ ...extra, quem: id, evento: 'conexão falhou' });
        largar(id);
      }
    };
    await pc.setLocalDescription();
    canal.enviar({ sdp: pc.localDescription, sessao: extra.sessao }, id);
  }

  const canal = sinais('transmite', async (m) => {
    if (m.tipo === 'novo') return oferecer(m.de);
    if (m.tipo === 'saiu') return largar(m.de);
    if (m.tipo !== 'sinal') return;
    if (m.dados.denovo) return oferecer(m.de);
    const pc = conexoes.get(m.de)?.pc;
    if (!pc) return;
    if (m.dados.sdp) await pc.setRemoteDescription({ type: 'answer', sdp: ajustarSdp(m.dados.sdp.sdp, mbps * 1000) });
    if (m.dados.candidato) await pc.addIceCandidate(m.dados.candidato).catch(() => {});
  });

  $('video').muted = true;
  $('video').srcObject = midia;
  status();
  setInterval(() => {
    const fps = Math.min(...[...conexoes.values()].map((c) => c.fps ?? 60));
    document.title = fps < 10 ? 'JOGO PARADO OU MINIMIZADO' : 'Transmitindo';
  }, 2000);
  const parar = () => {
    canal.fechar();
    [...conexoes.keys()].forEach(largar);
    midia.getTracks().forEach((t) => t.stop());
    location.reload();
  };
  video.addEventListener('ended', parar);
  $('parar').onclick = parar;
}

async function assistir() {
  const recebe = [...new Set(RTCRtpReceiver.getCapabilities('video').codecs.map((c) => c.mimeType.split('/')[1]))].filter((c) => /^(H26|AV1|VP)/.test(c)).join(' ');
  let pc = null;
  let medir = null;
  const largar = () => { clearInterval(medir); pc?.close(); pc = null; };
  aviso('Esperando alguém transmitir...');

  const canal = sinais('assiste', async (m) => {
    if (m.tipo === 'saiu') {
      largar();
      return aviso('A transmissão terminou. Esperando a próxima...');
    }
    if (m.tipo !== 'sinal') return;
    if (m.dados.candidato) return pc?.addIceCandidate(m.dados.candidato).catch(() => {});
    if (!m.dados.sdp) return;
    largar();
    const inicio = performance.now();
    aviso('Conectando...');
    const esta = novaConexao();
    pc = esta;
    const midia = new MediaStream();
    esta.ontrack = (e) => midia.addTrack(e.track);
    esta.onicecandidate = (e) => e.candidate && canal.enviar({ candidato: e.candidate }, m.de);
    esta.onconnectionstatechange = () => {
      if (esta !== pc) return;
      if (esta.connectionState === 'failed') {
        aviso('Não consegui a conexão direta. Tentando de novo...');
        anotar({ papel: 'assiste', sessao: m.dados.sessao, quem: eu, evento: 'conexão falhou' });
        setTimeout(() => canal.enviar({ denovo: true }), 2000);
      }
    };
    await esta.setRemoteDescription(m.dados.sdp);
    const resposta = await esta.createAnswer();
    await esta.setLocalDescription({ type: 'answer', sdp: ajustarSdp(resposta.sdp) });
    canal.enviar({ sdp: esta.localDescription }, m.de);
    const v = $('video');
    v.srcObject = midia;
    v.addEventListener('playing', () => {
      const imagemS = +((performance.now() - inicio) / 1000).toFixed(1);
      aviso(`Imagem em ${imagemS} s. ${midia.getAudioTracks().length ? '' : 'Transmissão sem som.'}`);
      medir = medidor(esta, { papel: 'assiste', sessao: m.dados.sessao, quem: eu, recebe, imagemS });
    }, { once: true });
    v.play().catch((e) => {
      if (e.name !== 'NotAllowedError') return;
      v.muted = true;
      return v.play();
    });
  });
}
const eu = crypto.randomUUID().slice(0, 4);

// Uma linha a cada 5 s, com a diferença desde a anterior. Vai para o log da sonda.
const paineis = new Map();
function medidor(pc, extra, conexao) {
  let antes = null;
  const uma = async () => {
    const s = [...(await pc.getStats()).values()];
    const tipo = (t, f = () => true) => s.find((x) => x.type === t && f(x));
    const ehVideo = (x) => x.kind === 'video';
    const envia = extra.papel === 'transmite';
    const v = tipo(envia ? 'outbound-rtp' : 'inbound-rtp', ehVideo);
    if (!v || pc.connectionState === 'closed') return;
    const a = antes;
    antes = v;
    if (!a || a.id !== v.id) return;
    const d = (c) => (v[c] ?? 0) - (a[c] ?? 0);
    const media = (soma, n) => (d(n) > 0 ? +((1000 * d(soma)) / d(n)).toFixed(1) : null);
    const seg = (v.timestamp - a.timestamp) / 1000;
    const par = tipo('candidate-pair', (x) => x.nominated && x.state === 'succeeded');
    const codec = s.find((x) => x.id === v.codecId);
    const lado = (id) => { const c = s.find((x) => x.id === id); return c && `${c.candidateType}${c.address?.includes(':') ? ' v6' : ''} ${c.protocol}`; };
    const linha = {
      ...extra,
      tamanho: `${v.frameWidth}x${v.frameHeight}`,
      fps: +((envia ? d('framesEncoded') : d('framesDecoded')) / seg).toFixed(1),
      mbpsReal: +((8 * d(envia ? 'bytesSent' : 'bytesReceived')) / seg / 1e6).toFixed(2),
      codec: codec?.mimeType, perfil: codec?.sdpFmtpLine,
      caminho: par ? `${lado(par.localCandidateId)} > ${lado(par.remoteCandidateId)}` : null,
      rttMs: par ? Math.round(1000 * par.currentRoundTripTime) : null,
    };
    if (envia) {
      const r = tipo('remote-inbound-rtp', ehVideo);
      Object.assign(linha, {
        fpsCapturado: tipo('media-source', ehVideo)?.framesPerSecond,
        limite: v.qualityLimitationReason,
        encoder: v.encoderImplementation, porHardware: v.powerEfficientEncoder,
        codificarMs: media('totalEncodeTime', 'framesEncoded'),
        perda: r?.fractionLost, uploadEstimado: par?.availableOutgoingBitrate && +(par.availableOutgoingBitrate / 1e6).toFixed(1),
      });
    } else {
      Object.assign(linha, {
        decoder: v.decoderImplementation, porHardware: v.powerEfficientDecoder,
        perdidos: d('packetsLost'), recebidos: d('packetsReceived'), descartados: d('framesDropped'),
        travadas: d('freezeCount'), travadoS: +d('totalFreezesDuration').toFixed(2),
        filaMs: media('jitterBufferDelay', 'jitterBufferEmittedCount'),
        processarMs: media('totalProcessingDelay', 'framesDecoded'),
      });
    }
    paineis.set(extra.quem, Object.entries(linha).filter(([k]) => k !== 'sessao').map(([k, x]) => `${k}: ${x}`).join(' | '));
    $('painel').textContent = [...paineis.values()].join('\n\n');
    if (conexao) conexao.fps = linha.fpsCapturado;
    anotar(linha);
  };
  uma();
  return setInterval(uma, 5000);
}

const iniciar = (f) => async () => {
  $('escolha').hidden = true;
  $('controles').hidden = false;
  try {
    await f();
  } catch (e) {
    $('escolha').hidden = false;
    $('controles').hidden = true;
    aviso(e.name === 'NotAllowedError' ? 'Você cancelou a escolha da tela.' : 'Erro: ' + e.message);
  }
};
$('transmitir').onclick = iniciar(transmitir);
$('assistir').onclick = iniciar(assistir);
$('parar').onclick = () => location.reload();
$('cheia').onclick = () => $('video').requestFullscreen();
if (!chave) aviso('Link incompleto: falta a chave depois do #k=');
