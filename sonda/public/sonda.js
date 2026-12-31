const $ = (id) => document.getElementById(id);
const chave = new URLSearchParams(location.hash.slice(1)).get('k') ?? '';
if (location.search.includes('teste')) $('rotuloFonte').hidden = false;
const aviso = (t) => { $('aviso').textContent = t; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(metodo, caminho, corpo) {
  const r = await fetch('/api/' + caminho, {
    method: metodo,
    headers: { 'x-chave': chave, 'content-type': 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  const erro = j.erro ?? j.errorDescription ?? j.tracks?.find((t) => t.errorCode)?.errorDescription;
  if (!r.ok || erro) throw new Error(erro ?? `${caminho}: ${r.status}`);
  return j;
}

const novaConexao = () => new RTCPeerConnection({
  iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
  bundlePolicy: 'max-bundle',
});

const candidatos = (pc) => pc.iceGatheringState === 'complete' ? null : Promise.race([
  new Promise((r) => pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r())),
  espera(1500),
]);

const conectada = (pc) => new Promise((ok, falha) => {
  const ver = () => {
    if (pc.connectionState === 'connected') ok();
    if (pc.connectionState === 'failed') falha(new Error('a conexão de vídeo falhou'));
  };
  pc.addEventListener('connectionstatechange', ver);
  ver();
  setTimeout(() => falha(new Error('a conexão de vídeo não abriu em 15 s')), 15000);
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
  const inicio = performance.now();
  const midia = await capturar();
  const [video] = midia.getVideoTracks();
  const [audio] = midia.getAudioTracks();
  video.contentHint = 'motion';
  aviso('Conectando...');

  const pc = novaConexao();
  const mbps = Number($('mbps').value);
  const codec = $('codec').value;
  const tv = pc.addTransceiver(video, {
    direction: 'sendonly',
    sendEncodings: [{ maxBitrate: mbps * 1e6, maxFramerate: 60, priority: 'high', networkPriority: 'high' }],
  });
  const todos = RTCRtpSender.getCapabilities('video').codecs;
  const nome = (c) => c.mimeType.split('/')[1].toUpperCase();
  const alvo = todos.filter((c) => nome(c) === codec);
  if (!alvo.length) throw new Error(`este navegador não transmite em ${codec}`);
  // No H.264, o perfil High (64) comprime melhor que o Baseline (42).
  alvo.sort((a, b) => /profile-level-id=64/.test(b.sdpFmtpLine ?? '') - /profile-level-id=64/.test(a.sdpFmtpLine ?? ''));
  tv.setCodecPreferences([...alvo, ...todos.filter((c) => ['RTX', 'RED', 'ULPFEC'].includes(nome(c)))]);
  const { powerEfficient } = await navigator.mediaCapabilities.encodingInfo({
    type: 'webrtc',
    video: { contentType: `${alvo[0].mimeType};${alvo[0].sdpFmtpLine}`, width: 1920, height: 1080, bitrate: mbps * 1e6, framerate: 60 },
  }).catch(() => ({}));
  const ta = audio && pc.addTransceiver(audio, { direction: 'sendonly' });

  await pc.setLocalDescription(await pc.createOffer());
  await candidatos(pc);
  const { sessionId } = await api('POST', 'sfu/sessions/new');
  const tracks = [{ location: 'local', mid: tv.mid, trackName: 'video' }];
  if (ta) tracks.push({ location: 'local', mid: ta.mid, trackName: 'audio' });
  const r = await api('POST', `sfu/sessions/${sessionId}/tracks/new`, {
    sessionDescription: { type: 'offer', sdp: pc.localDescription.sdp }, tracks,
  });
  await pc.setRemoteDescription({ type: 'answer', sdp: ajustarSdp(r.sessionDescription.sdp, mbps * 700) });
  await conectada(pc);

  const p = tv.sender.getParameters();
  p.degradationPreference = 'maintain-framerate';
  await tv.sender.setParameters(p).catch(() => {});

  await api('PUT', 'estado', { sessao: sessionId, tracks: tracks.map((t) => t.trackName) });
  const noAr = Math.round(performance.now() - inicio);
  const captura = video.getSettings();
  $('video').muted = true;
  $('video').srcObject = midia;
  aviso(`No ar em ${(noAr / 1000).toFixed(1)} s. ${audio ? 'Com som: ' + audio.label : 'SEM SOM'}. Pode voltar ao jogo.`);

  const extra = {
    papel: 'transmite', sessao: sessionId, codecPedido: codec, mbps, noArMs: noAr,
    superficie: captura.displaySurface, encoderEficiente: powerEfficient ?? null, somPedido: $('som').value, som: audio?.label ?? null,
  };
  const medir = medidor(pc, extra);
  const parar = async () => {
    clearInterval(medir);
    midia.getTracks().forEach((t) => t.stop());
    pc.close();
    await api('PUT', 'estado', null).catch(() => {});
    location.reload();
  };
  video.addEventListener('ended', parar);
  $('parar').onclick = parar;
  pc.addEventListener('connectionstatechange', () => aviso('Conexão: ' + pc.connectionState));
}

async function assistir() {
  let atual = null;
  let pc = null;
  let medir = null;
  const recebe = [...new Set(RTCRtpReceiver.getCapabilities('video').codecs.map((c) => c.mimeType.split('/')[1]))].filter((c) => /^(H26|AV1|VP)/.test(c)).join(' ');
  aviso('Esperando alguém transmitir...');
  for (;;) {
    try {
      const e = await api('GET', 'estado');
      if (e?.sessao !== atual?.sessao) {
        clearInterval(medir);
        pc?.close();
        atual = null;
        if (e) {
          pc = await puxar(e);
          medir = medidor(pc, { papel: 'assiste', sessao: e.sessao, recebe });
        } else aviso('Esperando alguém transmitir...');
        atual = e;
      }
    } catch (erro) {
      aviso('Erro: ' + erro.message + '. Tentando de novo...');
    }
    await espera(2000);
  }
}

async function puxar(e) {
  const inicio = performance.now();
  const pc = novaConexao();
  const midia = new MediaStream();
  pc.addEventListener('track', (ev) => midia.addTrack(ev.track));
  const { sessionId } = await api('POST', 'sfu/sessions/new');
  const r = await api('POST', `sfu/sessions/${sessionId}/tracks/new`, {
    tracks: e.tracks.map((trackName) => ({ location: 'remote', sessionId: e.sessao, trackName })),
  });
  await pc.setRemoteDescription(r.sessionDescription);
  const resposta = await pc.createAnswer();
  await pc.setLocalDescription({ type: 'answer', sdp: ajustarSdp(resposta.sdp) });
  await candidatos(pc);
  await api('PUT', `sfu/sessions/${sessionId}/renegotiate`, {
    sessionDescription: { type: 'answer', sdp: pc.localDescription.sdp },
  });
  await conectada(pc);
  const v = $('video');
  v.srcObject = midia;
  v.addEventListener('playing', () => {
    aviso(`Imagem em ${((performance.now() - inicio) / 1000).toFixed(1)} s. ${midia.getAudioTracks().length ? '' : 'Transmissão sem som.'}`);
  }, { once: true });
  await v.play().catch(() => { v.muted = true; return v.play(); });
  return pc;
}

// Uma linha a cada 5 s, com a diferença desde a anterior. Vai para o log da sonda.
function medidor(pc, extra) {
  let antes = null;
  const uma = async () => {
    const s = [...(await pc.getStats()).values()];
    const tipo = (t, f = () => true) => s.find((x) => x.type === t && f(x));
    const ehVideo = (x) => x.kind === 'video';
    const envia = extra.papel === 'transmite';
    const v = tipo(envia ? 'outbound-rtp' : 'inbound-rtp', ehVideo);
    if (!v) return;
    const a = antes;
    antes = v;
    if (!a || a.id !== v.id) return;
    const d = (c) => (v[c] ?? 0) - (a[c] ?? 0);
    const media = (soma, n) => (d(n) > 0 ? +((1000 * d(soma)) / d(n)).toFixed(1) : null);
    const seg = (v.timestamp - a.timestamp) / 1000;
    const par = tipo('candidate-pair', (x) => x.nominated && x.state === 'succeeded');
    const codec = s.find((x) => x.id === v.codecId);
    const linha = {
      ...extra,
      tamanho: `${v.frameWidth}x${v.frameHeight}`,
      fps: +((envia ? d('framesEncoded') : d('framesDecoded')) / seg).toFixed(1),
      mbpsReal: +((8 * d(envia ? 'bytesSent' : 'bytesReceived')) / seg / 1e6).toFixed(2),
      codec: codec?.mimeType, perfil: codec?.sdpFmtpLine,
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
    $('painel').textContent = Object.entries(linha).filter(([k]) => k !== 'sessao').map(([k, x]) => `${k}: ${x}`).join('\n');
    api('POST', 'log', linha).catch(() => {});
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
