// RN-14: a imagem parou? Com o ajudante, ele sabe se a janela está minimizada; sem ele, olha-se o fps.

export interface Parada {
  parada: boolean;
  desde: number | null; // quando as leituras começaram a dizer o contrário
}

export interface Leitura {
  fps?: number; // da captura
  minimizada?: boolean; // só com o ajudante, e só para janela
}

export const INICIAL: Parada = { parada: false, desde: null };

const MINIMO_DE_FPS = 10;
const PARA_PARAR_MS = 5_000;
const PARA_VOLTAR_MS = 2_000;

export function medir(estado: Parada, { fps, minimizada }: Leitura, agora: number): Parada {
  const { parada, desde } = estado;
  const firme = (valor: boolean) => (parada === valor && desde === null ? estado : { parada: valor, desde: null });
  if (minimizada !== undefined) return firme(minimizada);
  if (fps === undefined || fps < MINIMO_DE_FPS === parada) return firme(parada);
  const inicio = desde ?? agora;
  if (agora - inicio >= (parada ? PARA_VOLTAR_MS : PARA_PARAR_MS)) return { parada: !parada, desde: null };
  return desde === null ? { parada, desde: inicio } : estado;
}
