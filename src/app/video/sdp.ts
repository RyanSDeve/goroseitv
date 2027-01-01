// O WebRTC começa em ~300 kbps e sobe devagar; isto faz o Chrome partir perto do alvo.
export const INICIO_KBPS = 4000;

const VIDEO = /^a=rtpmap:(\d+) (H264|VP8|VP9|AV1)\//i; // fora: rtx, red e ulpfec

export function ajustarSdp(sdp: string, kbps = INICIO_KBPS): string {
  const video = new Set<string>();
  let emVideo = false;
  return sdp
    .split('\r\n')
    .map((linha) => {
      if (linha.startsWith('m=')) emVideo = linha.startsWith('m=video');
      if (!emVideo) return linha;
      const codec = linha.match(VIDEO)?.[1];
      if (codec) video.add(codec);
      const parametros = linha.match(/^a=fmtp:(\d+) /)?.[1];
      return parametros && video.has(parametros) ? `${linha};x-google-start-bitrate=${kbps}` : linha;
    })
    .join('\r\n');
}

const ESTEREO = ';stereo=1;sprop-stereo=1;maxaveragebitrate=128000';

// O som do jogo é música: sem isto o Chrome junta os dois canais e aperta o Opus. Vale na resposta, dos dois lados.
export function somEstereo(sdp: string): string {
  const opus = new Set<string>();
  return sdp
    .split('\r\n')
    .map((linha) => {
      const codec = linha.match(/^a=rtpmap:(\d+) opus\//i)?.[1];
      if (codec) opus.add(codec);
      const parametros = linha.match(/^a=fmtp:(\d+) /)?.[1];
      return parametros && opus.has(parametros) && !linha.includes(ESTEREO) ? `${linha}${ESTEREO}` : linha;
    })
    .join('\r\n');
}
