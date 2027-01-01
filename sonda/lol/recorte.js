// Captura, três caminhos (A direto, B recorte no Worker, C canvas) e um espectador na mesma página.
const video = document.querySelector('video');
const trilhas = {};
let original;
let envio;
let transmissor;
let espectador;
let worker;
let ofertas = 0;
let atual = 'A';
let corte = null;
let vigia = { quadros: 0, errados: 0 };

// Fonte inventada: vermelho em volta, verde no retângulo 1280x720 do meio.
function fonteFalsa() {
  const c = document.createElement('canvas');
  c.width = 1920;
  c.height = 1080;
  const d = c.getContext('2d');
  let n = 0;
  setInterval(() => {
    d.fillStyle = '#ff0000';
    d.fillRect(0, 0, 1920, 1080);
    d.fillStyle = '#00ff00';
    d.fillRect(320, 180, 1280, 720);
    d.fillStyle = '#ffffff';
    d.fillRect(860 + ((n++ * 7) % 200), 500, 40, 40);
  }, 16);
  return c.captureStream(60).getVideoTracks()[0];
}

function caminhoB() {
  const entrada = new MediaStreamTrackProcessor({ track: original.clone() }).readable;
  const gerador = new MediaStreamTrackGenerator({ kind: 'video' });
  worker = new Worker('recorte.worker.js', { type: 'module' });
  worker.postMessage({ entrada, saida: gerador.writable }, [entrada, gerador.writable]);
  worker.postMessage({ retangulo: corte });
  return gerador;
}

async function caminhoC() {
  const v = document.createElement('video');
  v.muted = true;
  v.srcObject = new MediaStream([original.clone()]);
  await v.play();
  const c = document.createElement('canvas');
  const d = c.getContext('2d');
  const desenha = () => {
    const r = corte ?? { x: 0, y: 0, w: v.videoWidth, h: v.videoHeight };
    if (c.width !== r.w || c.height !== r.h) Object.assign(c, { width: r.w, height: r.h });
    d.drawImage(v, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    v.requestVideoFrameCallback(desenha);
  };
  v.requestVideoFrameCallback(desenha);
  return c.captureStream(60).getVideoTracks()[0];
}

async function iniciar({ fonte }) {
  original =
    fonte === 'tela'
      ? (await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 60, max: 60 } }, audio: false })).getVideoTracks()[0]
      : fonteFalsa();
  trilhas.A = original;
  transmissor = new RTCPeerConnection();
  espectador = new RTCPeerConnection();
  transmissor.onicecandidate = (e) => e.candidate && espectador.addIceCandidate(e.candidate);
  espectador.onicecandidate = (e) => e.candidate && transmissor.addIceCandidate(e.candidate);
  espectador.ontrack = (e) => {
    video.srcObject = new MediaStream([e.track]);
  };
  const t = transmissor.addTransceiver(original, { direction: 'sendonly' });
  const codecs = RTCRtpSender.getCapabilities('video').codecs;
  t.setCodecPreferences([...codecs].sort((a, b) => (b.mimeType === 'video/H264') - (a.mimeType === 'video/H264')));
  envio = t.sender;
  ofertas++;
  await transmissor.setLocalDescription(await transmissor.createOffer());
  await espectador.setRemoteDescription(transmissor.localDescription);
  await espectador.setLocalDescription(await espectador.createAnswer());
  await transmissor.setRemoteDescription(espectador.localDescription);
  // A primeira oferta é a de cima; qualquer pedido depois daqui é nova negociação.
  setTimeout(() => {
    transmissor.onnegotiationneeded = () => ofertas++;
  }, 1000);
  const p = envio.getParameters();
  p.degradationPreference = 'maintain-resolution';
  Object.assign(p.encodings[0], { maxBitrate: 12_000_000, maxFramerate: 60 });
  await envio.setParameters(p);
  const s = original.getSettings();
  return { tipo: s.displaySurface ?? 'inventada', tamanho: `${s.width ?? 1920}x${s.height ?? 1080}`, rotulo: original.label };
}

async function usar(caminho) {
  trilhas[caminho] ??= caminho === 'B' ? caminhoB() : await caminhoC();
  atual = caminho;
  await envio.replaceTrack(trilhas[caminho]);
}

function retangulo(r) {
  corte = r;
  worker?.postMessage({ retangulo: r });
}

const quadrosDoWorker = () =>
  new Promise((ok) => {
    worker.onmessage = (e) => ok(e.data.quadros);
    worker.postMessage({ contar: true });
  });

async function medir() {
  const saida = [...(await transmissor.getStats()).values()];
  const entrada = [...(await espectador.getStats()).values()];
  const enviado = saida.find((x) => x.type === 'outbound-rtp');
  const fonte = saida.find((x) => x.type === 'media-source');
  const recebido = entrada.find((x) => x.type === 'inbound-rtp');
  // Quadros da captura: os da trilha original; em B, também os que o Worker recebeu.
  const capturados = original.stats?.totalFrames ?? (atual === 'B' ? await quadrosDoWorker() : (fonte?.frames ?? 0));
  return {
    agora: performance.now(),
    capturados,
    daFonte: fonte?.frames ?? 0,
    codificados: enviado?.framesEncoded ?? 0,
    tempoCodificando: enviado?.totalEncodeTime ?? 0,
    codificador: enviado?.encoderImplementation,
    eficiente: enviado?.powerEfficientEncoder,
    recebidos: recebido?.framesDecoded ?? 0,
    largura: recebido?.frameWidth,
    altura: recebido?.frameHeight,
    pagina: document.visibilityState,
    ofertas,
  };
}

// Olha cada quadro recebido. Com a fonte inventada, confere as cores dos cantos pelo tamanho.
function vigiar(cores) {
  vigia = { quadros: 0, errados: 0 };
  const c = new OffscreenCanvas(1, 1);
  const d = c.getContext('2d', { willReadFrequently: true });
  const verde = (x, y) => {
    d.drawImage(video, x, y, 1, 1, 0, 0, 1, 1);
    const [r, g] = d.getImageData(0, 0, 1, 1).data;
    return g > 150 && r < 100;
  };
  const olha = () => {
    const { videoWidth: w, videoHeight: h } = video;
    vigia.quadros++;
    if (cores) {
      const cantos = [verde(8, 8), verde(w - 9, 8), verde(8, h - 9), verde(w - 9, h - 9)];
      const cortado = w === 1280 && h === 720;
      if (cortado ? !cantos.every(Boolean) : cantos.some(Boolean)) vigia.errados++;
    }
    video.requestVideoFrameCallback(olha);
  };
  video.requestVideoFrameCallback(olha);
}

const vigiado = () => vigia;
