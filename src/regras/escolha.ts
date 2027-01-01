// O que esta pessoa tem na tela. O que não está na tela não é pedido (RN-04).
export interface Escolha {
  vistas: readonly string[]; // transmissões dos outros, na ordem em que foram abertas
  noAr: boolean;
  grande: boolean; // pediu a própria tela grande
  escondida: boolean; // aba escondida
}

export const INICIAL: Escolha = { vistas: [], noAr: false, grande: false, escondida: false };

const MAXIMO_DE_VISTAS = 4;

// A cada visão. `transmissoes`: os ids dos outros no ar, do mais antigo ao mais novo.
export function atualizar(
  escolha: Escolha,
  { transmissoes, noAr }: { transmissoes: readonly string[]; noAr: boolean },
): Escolha {
  const ficam = escolha.vistas.filter((id) => transmissoes.includes(id));
  const vistas = ficam.length ? ficam : transmissoes.slice(0, 1);
  return { ...escolha, vistas, noAr, grande: noAr && escolha.grande };
}

export const ver = (escolha: Escolha, id: string): Escolha => ({ ...escolha, vistas: [id], grande: false });

export function junto(escolha: Escolha, id: string): Escolha {
  if (escolha.vistas.includes(id) || escolha.vistas.length >= MAXIMO_DE_VISTAS) return escolha;
  return { ...escolha, vistas: [...escolha.vistas, id], grande: false };
}

export function tirar(escolha: Escolha, id: string): Escolha {
  if (escolha.vistas.length < 2) return escolha;
  return { ...escolha, vistas: escolha.vistas.filter((v) => v !== id) };
}

export const maior = (escolha: Escolha): Escolha => (escolha.noAr ? { ...escolha, grande: true } : escolha);
export const menor = (escolha: Escolha): Escolha => ({ ...escolha, grande: false });
export const esconder = (escolha: Escolha): Escolha => ({ ...escolha, escondida: true });
export const mostrar = (escolha: Escolha): Escolha => ({ ...escolha, escondida: false });

// RN-16: sozinho no ar, já fica grande.
export const propriaGrande = ({ noAr, grande, vistas }: Escolha): boolean => noAr && (grande || vistas.length === 0);

// O que pedir à sala. Com a própria tela grande, as outras viram miniaturas paradas.
export const pedido = (escolha: Escolha): readonly string[] =>
  escolha.escondida || propriaGrande(escolha) ? [] : escolha.vistas;
