// O que o `getStats` de um envio diz, no formato da regra de `banda.ts`.
import type { Medida } from '../../regras/banda';

// A estimativa do Chrome começa em ~4 Mbps e leva alguns segundos para subir: contada cedo, cortaria à toa.
const AQUECER_MS = 6_000;
const AQUECER_NO_MAXIMO_MS = 20_000;
const AINDA_SOBE = 1.05;

export interface Anterior {
  desde: number; // a primeira leitura desta conexão
  quando: number;
  bytes?: number;
  disponivel?: number;
  assentou: boolean; // a estimativa já parou de subir uma vez
}

type Linha = Record<string, unknown>;

const numero = (valor: unknown): number | undefined =>
  typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;

export function medirEnvio(id: string, relatorio: RTCStatsReport, anterior: Anterior | undefined, agora: number) {
  const linhas = new Map<string, Linha>();
  relatorio.forEach((linha: Linha, chave: string) => {
    linhas.set(chave, linha);
  });
  const todas = [...linhas.values()];
  const doVideo = (type: string) => todas.find((l) => l.type === type && l.kind === 'video');
  const saida = doVideo('outbound-rtp');
  const chegada = doVideo('remote-inbound-rtp');
  const escolhido = todas.find((l) => l.type === 'transport')?.selectedCandidatePairId;
  const par =
    linhas.get(String(escolhido)) ??
    todas.find((l) => l.type === 'candidate-pair' && l.nominated === true && l.state === 'succeeded');

  const bytes = numero(saida?.bytesSent);
  const disponivel = numero(par?.availableOutgoingBitrate);
  const desde = anterior?.desde ?? agora;
  const idade = agora - desde;
  const parou =
    disponivel !== undefined &&
    anterior?.disponivel !== undefined &&
    disponivel <= anterior.disponivel * AINDA_SOBE;
  const assentou = anterior?.assentou === true || idade >= AQUECER_NO_MAXIMO_MS || (idade >= AQUECER_MS && parou);

  const medida: Medida = { id };
  if (bytes !== undefined && anterior?.bytes !== undefined && bytes >= anterior.bytes && agora > anterior.quando) {
    medida.enviado = ((bytes - anterior.bytes) * 8000) / (agora - anterior.quando);
  }
  // Com a imagem parada ou o PC no limite, a estimativa baixa não quer dizer internet fraca.
  const motivo = saida?.qualityLimitationReason;
  if (assentou && (motivo === undefined || motivo === 'bandwidth') && disponivel !== undefined) {
    medida.disponivel = disponivel;
  }
  const perda = numero(chegada?.fractionLost);
  if (perda !== undefined) medida.perda = perda;
  const volta = numero(par?.currentRoundTripTime) ?? numero(chegada?.roundTripTime);
  if (volta !== undefined) medida.volta = volta * 1000;

  return { medida, anterior: { desde, quando: agora, bytes, disponivel, assentou } satisfies Anterior };
}
