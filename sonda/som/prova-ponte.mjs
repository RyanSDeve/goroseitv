// Prova: o som do ajudante chega na página https, vira faixa de áudio e atravessa o WebRTC.
// Chrome sem janela; só lê a página da sonda, não publica nem grava nada. Toca dois tons baixos por ~40 s.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const url = /https:\/\/\S+/.exec(readFileSync(new URL('../.dev.vars', import.meta.url), 'utf8'))[0];
const pasta = mkdtempSync(join(tmpdir(), 'ponte-'));
const exe = (nome) => {
  const saida = join(pasta, `${nome}.exe`);
  execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', `/out:${saida}`, `${nome}.cs`], { cwd: import.meta.dirname, stdio: 'inherit' });
  return saida;
};
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const filhos = [];
const solta = (cmd, args) => { const f = spawn(cmd, args, { windowsHide: true }); filhos.push(f); return f; };

// Roda dentro da página.
async function naPagina(porta, segundos) {
  const r = { permissao: (await navigator.permissions.query({ name: 'loopback-network' }).catch(() => null))?.state };
  const ws = new WebSocket(`ws://127.0.0.1:${porta}`);
  ws.binaryType = 'arraybuffer';
  const abriu = await new Promise((ok) => { ws.onopen = () => ok(true); ws.onerror = () => ok(false); setTimeout(() => ok(false), 5000); });
  if (!abriu) return { ...r, abriu };
  const ctx = new AudioContext({ sampleRate: 48000 });
  const codigo = `registerProcessor('fila', class extends AudioWorkletProcessor {
    constructor() { super(); this.q = []; this.n = 0; this.i = 0; this.tocando = false; this.faltou = 0; this.cortou = 0; this.blocos = 0;
      this.port.onmessage = (e) => { const v = new Int16Array(e.data); this.q.push(v); this.n += v.length / 2;
        if (this.n > 9600) while (this.n > 2400) { const f = this.q.shift(); this.n -= f.length / 2 - this.i; this.i = 0; this.cortou++; } }; }
    process(_, [s]) {
      if (!this.tocando) { if (this.n < 2400) return true; this.tocando = true; }
      for (let k = 0; k < s[0].length; k++) {
        const f = this.q[0]; if (!f) { this.faltou++; this.tocando = false; break; }
        s[0][k] = f[this.i * 2] / 32768; s[1][k] = f[this.i * 2 + 1] / 32768; this.n--;
        if (++this.i * 2 >= f.length) { this.q.shift(); this.i = 0; } }
      if (++this.blocos % 375 === 0) this.port.postMessage({ filaMs: Math.round(this.n / 48), faltou: this.faltou, cortou: this.cortou });
      return true; } });`;
  await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
  const no = new AudioWorkletNode(ctx, 'fila', { numberOfInputs: 0, outputChannelCount: [2] });
  const filas = [];
  let bytes = 0;
  no.port.onmessage = (e) => filas.push(e.data);
  ws.onmessage = (e) => { bytes += e.data.byteLength; no.port.postMessage(e.data, [e.data]); };
  const destino = ctx.createMediaStreamDestination();
  no.connect(destino);
  await ctx.resume();

  const a = new RTCPeerConnection();
  const b = new RTCPeerConnection();
  a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate);
  b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate);
  const chegou = new Promise((ok) => { b.ontrack = (e) => ok(e.streams[0]); });
  a.addTrack(destino.stream.getAudioTracks()[0], destino.stream);
  const musica = (d) => ({ type: d.type, sdp: d.sdp.replace('useinbandfec=1', 'useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000') });
  await a.setLocalDescription(await a.createOffer());
  await b.setRemoteDescription(a.localDescription);
  await b.setLocalDescription(musica(await b.createAnswer()));
  await a.setRemoteDescription(b.localDescription);
  const remoto = await chegou;
  const mudo = new Audio(); mudo.muted = true; mudo.srcObject = remoto; await mudo.play();
  const ouvido = ctx.createAnalyser(); ouvido.fftSize = 32768; ouvido.smoothingTimeConstant = 0;
  ctx.createMediaStreamSource(remoto).connect(ouvido);
  const espectro = new Float32Array(ouvido.frequencyBinCount);
  const leituras = [];
  for (let s = 0; s < segundos; s++) {
    await new Promise((ok) => setTimeout(ok, 1000));
    ouvido.getFloatFrequencyData(espectro);
    leituras.push([6150, 9370, 12790].map((hz) => { const i = Math.round((hz / 48000) * ouvido.fftSize); return Math.round(Math.max(...espectro.slice(i - 3, i + 4))); }));
  }
  const db = (k) => leituras.map((l) => l[k]).sort((x, y) => x - y)[Math.floor(leituras.length / 2)];
  ws.close();
  return { ...r, abriu, kbPorSegundo: Math.round(bytes / segundos / 1000), medianaDb: { jogo: db(0), voz: db(1), fundo: db(2) }, fila: filas.at(-1), porSegundo: filas.map((f) => `${f.filaMs}/${f.cortou}/${f.faltou}`) };
}

try {
  const som = exe('som');
  const ajudante = exe('ajudante');
  solta(som, ['6150', '60']);
  const voz = solta(som, ['9370', '60']);
  const porta = 47613;
  const h = solta(ajudante, [String(porta), String(voz.pid), new URL(url).origin]);
  h.stdout.on('data', (d) => process.stdout.write(`ajudante: ${d}`));

  const controle = solta(ajudante, [String(porta + 1), '999999', new URL(url).origin]);
  controle.stdout.on('data', () => {});
  const perfil = join(pasta, 'perfil');
  const chrome = solta('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--autoplay-policy=no-user-gesture-required', '--mute-audio', 'about:blank']);
  const endereco = await new Promise((ok) => { let t = ''; chrome.stderr.on('data', (d) => { t += d; const m = /ws:\/\/\S+/.exec(t); if (m) ok(m[0]); }); });
  const cdp = new WebSocket(endereco);
  await new Promise((ok) => { cdp.onopen = ok; });
  let n = 0;
  const pendentes = new Map();
  cdp.onmessage = (e) => { const m = JSON.parse(e.data); pendentes.get(m.id)?.(m); };
  const chama = (method, params = {}, sessionId) => new Promise((ok, erro) => { pendentes.set(++n, (m) => (m.error ? erro(new Error(m.error.message)) : ok(m.result))); cdp.send(JSON.stringify({ id: n, method, params, sessionId })); });
  const { targetId } = await chama('Target.createTarget', { url });
  const { sessionId } = await chama('Target.attachToTarget', { targetId, flatten: true });
  await espera(3000);
  const roda = async (segundos, p = porta) => (await chama('Runtime.evaluate', { expression: `(${naPagina})(${p}, ${segundos})`, awaitPromise: true, returnByValue: true }, sessionId));
  const mostra = (titulo, r) => console.log(titulo, JSON.stringify(r.result.value ?? r.exceptionDetails));
  mostra('sem permissão:', await roda(3));
  await chama('Browser.setPermission', { origin: new URL(url).origin, permission: { name: 'loopback-network' }, setting: 'granted' });
  mostra('controle, sem excluir a voz:', await roda(8, porta + 1));
  mostra('excluindo a voz:', await roda(20));
} finally {
  for (const f of filhos) f.kill();
  await espera(1500);
  rmSync(pasta, { recursive: true, force: true, maxRetries: 5 });
}
