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
