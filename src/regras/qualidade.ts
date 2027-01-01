// RN-15: quem transmite escolhe só resolução, fps e com ou sem som. O bitrate é automático.

export interface Qualidade {
  resolucao: '720p' | '1080p' | 'original';
  fps: 30 | 60;
  som: boolean;
}

export const PADRAO: Qualidade = { resolucao: '1080p', fps: 60, som: true };

// `salvo` é o texto guardado no navegador, que pode ter vindo de qualquer lugar.
export function lerQualidade(salvo: string | null): Qualidade {
  let lido: unknown;
  try {
    lido = JSON.parse(salvo ?? 'null');
  } catch {
    return PADRAO;
  }
  const { resolucao, fps, som } = (lido ?? {}) as Record<string, unknown>;
  if (resolucao !== '720p' && resolucao !== '1080p' && resolucao !== 'original') return PADRAO;
  if ((fps !== 30 && fps !== 60) || typeof som !== 'boolean') return PADRAO;
  return { resolucao, fps, som };
}

const TETOS_MBPS = { '720p': { 30: 4, 60: 6 }, '1080p': { 30: 8, 60: 12 }, original: { 30: 12, 60: 12 } };

// Bits por segundo, por espectador.
export const tetoDe = ({ resolucao, fps }: Pick<Qualidade, 'resolucao' | 'fps'>): number =>
  TETOS_MBPS[resolucao][fps] * 1_000_000;
