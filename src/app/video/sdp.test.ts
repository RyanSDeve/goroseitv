import { describe, expect, test } from 'vitest';
import { ajustarSdp, somEstereo } from './sdp';

const sdp = [
  'v=0',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  'a=rtpmap:111 opus/48000/2',
  'a=fmtp:111 minptime=10;useinbandfec=1',
  'm=video 9 UDP/TLS/RTP/SAVPF 96 97 98 99 100',
  'a=rtpmap:96 H264/90000',
  'a=fmtp:96 profile-level-id=640c1f',
  'a=rtpmap:97 rtx/90000',
  'a=fmtp:97 apt=96',
  'a=rtpmap:98 VP9/90000',
  'a=fmtp:98 profile-id=0',
  'a=rtpmap:99 AV1/90000',
  'a=fmtp:99 level-idx=5',
  'a=rtpmap:100 red/90000',
  '',
].join('\r\n');

describe('o início de bitrate no SDP', () => {
  test('4.000 kbps só nos codecs de vídeo', () => {
    const saida = ajustarSdp(sdp).split('\r\n');
    expect(saida.filter((l) => l.includes('x-google'))).toEqual([
      'a=fmtp:96 profile-level-id=640c1f;x-google-start-bitrate=4000',
      'a=fmtp:98 profile-id=0;x-google-start-bitrate=4000',
      'a=fmtp:99 level-idx=5;x-google-start-bitrate=4000',
    ]);
  });

  test('o resto sai como entrou', () => {
    expect(ajustarSdp(sdp).replaceAll(';x-google-start-bitrate=4000', '')).toBe(sdp);
  });
});

describe('o som em estéreo no SDP', () => {
  test('128 kbps em estéreo só no Opus', () => {
    const saida = somEstereo(sdp).split('\r\n');
    expect(saida.filter((l) => l.includes('stereo'))).toEqual([
      'a=fmtp:111 minptime=10;useinbandfec=1;stereo=1;sprop-stereo=1;maxaveragebitrate=128000',
    ]);
    expect(somEstereo(sdp).replace(';stereo=1;sprop-stereo=1;maxaveragebitrate=128000', '')).toBe(sdp);
  });

  test('passar duas vezes não repete', () => {
    expect(somEstereo(somEstereo(sdp))).toBe(somEstereo(sdp));
  });
});
