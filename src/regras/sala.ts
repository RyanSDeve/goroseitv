export type Aparelho = 'pc' | 'celular';

export interface Vendo {
  id: string;
  conexao: string; // sorteada por quem assiste, nova a cada tentativa
}

export type EstadoNoAr = 'normal' | 'parada' | 'espera'; // RN-14 e RN-21

export interface Pessoa {
  id: string;
  apelido: string;
  aparelho: Aparelho;
  desde: number;
  fase: 'sala' | 'fila';
  noAr: null | { desde: number; som: boolean; estado: EstadoNoAr };
  vendo: readonly Vendo[];
}

export type Sala = readonly Pessoa[];

// Tudo que UMA pessoa pode saber.
export interface Visao {
  voce: { id: string; apelido: string; noAr: boolean };
  // Sem a própria, da mais antiga à mais nova.
  transmissoes: { id: string; apelido: string; desde: number; som: boolean; estado: EstadoNoAr }[];
  plateia: { id: string; apelido: string; conexao: string }[]; // vazia para quem não transmite
}

// RN-12: 10 na sala; do 11º ao 20º, fila. Toda entrada passa por aqui (a senha da fase 3 também).
export const MAXIMO_NA_SALA = 10;
const MAXIMO_NA_FILA = 10;

export interface Chegada {
  id: string;
  apelido: string;
  aparelho: Aparelho;
  agora: number;
}

export type Entrada = { sala: Sala; recusa: null } | { sala: Sala; recusa: 'sem-lugar' };

const quantos = (sala: Sala, fase: Pessoa['fase']): number => sala.filter((p) => p.fase === fase).length;

export function entrar(sala: Sala, { id, apelido, aparelho, agora }: Chegada): Entrada {
  if (sala.some((p) => p.id === id)) return { sala, recusa: null };
  const temLugar = quantos(sala, 'sala') < MAXIMO_NA_SALA;
  if (!temLugar && quantos(sala, 'fila') >= MAXIMO_NA_FILA) return { sala, recusa: 'sem-lugar' };
  const fase = temLugar ? 'sala' : 'fila';
  return { sala: [...sala, { id, apelido, aparelho, desde: agora, fase, noAr: null, vendo: [] }], recusa: null };
}

// A ordem de chegada vem de `desde`: o servidor remonta a sala sem ordem garantida.
function promover(sala: Sala): Sala {
  const livres = MAXIMO_NA_SALA - quantos(sala, 'sala');
  if (livres <= 0) return sala;
  const daVez = new Set(
    sala
      .filter((p) => p.fase === 'fila')
      .sort((a, b) => a.desde - b.desde)
      .slice(0, livres),
  );
  return sala.map((p) => (daVez.has(p) ? { ...p, fase: 'sala' } : p));
}

// Quem não mudou volta como o mesmo objeto.
export function sair(sala: Sala, id: string): Sala {
  if (!sala.some((p) => p.id === id)) return sala;
  const ficam = sala
    .filter((p) => p.id !== id)
    .map((p) => (p.vendo.some((v) => v.id === id) ? { ...p, vendo: p.vendo.filter((v) => v.id !== id) } : p));
  return promover(ficam);
}

// Voltou depois de cair, ainda na sala: lugar, transmissão e o que via continuam (desde, fase, noAr e vendo).
export function retomar(sala: Sala, id: string, apelido: string): Sala {
  if (!sala.some((p) => p.id === id && p.apelido !== apelido)) return sala;
  return trocarApelido(sala, id, apelido);
}

export function trocarApelido(sala: Sala, id: string, apelido: string): Sala {
  return sala.map((p) => (p.id === id ? { ...p, apelido } : p));
}
