// O que esta pessoa tem na tela. O que não está na tela não é pedido (RN-04).
export interface Escolha {
  vistas: readonly string[]; // transmissões dos outros, na ordem em que foram abertas
  noAr: boolean;
  grande: boolean; // pediu a própria tela grande
  escondida: boolean; // aba escondida
  sumidas: readonly Sumida[]; // vistas que acabaram sem a pessoa pedir; voltam se o mesmo id voltar
  ordem: readonly string[]; // como a tela estava antes da primeira sumir
  automatica: string | null; // aberta sozinha no lugar de uma sumida: dá o lugar de volta
}

interface Sumida {
  id: string;
  ate: number;
}

const SEM_LEMBRANCA = { sumidas: [], ordem: [], automatica: null };

export const INICIAL: Escolha = { vistas: [], noAr: false, grande: false, escondida: false, ...SEM_LEMBRANCA };

const MAXIMO_DE_VISTAS = 4;
const LEMBRAR_MS = 10 * 60_000; // o mesmo tempo em que a sala guarda o lugar de quem caiu

// A cada visão. `transmissoes`: os ids dos outros no ar, do mais antigo ao mais novo.
export function atualizar(
  escolha: Escolha,
  { transmissoes, noAr, agora = 0 }: { transmissoes: readonly string[]; noAr: boolean; agora?: number },
): Escolha {
  const noArAinda = (id: string) => transmissoes.includes(id);
  const lembradas = escolha.sumidas.filter((s) => s.ate > agora);
  const perdidas = escolha.vistas.filter((id) => !noArAinda(id) && id !== escolha.automatica);
  const ordem = lembradas.length ? escolha.ordem : escolha.vistas;
  const todas = [
    ...lembradas.filter((s) => !perdidas.includes(s.id)),
    ...perdidas.map((id) => ({ id, ate: agora + LEMBRAR_MS })),
  ];
  const voltaram = todas.flatMap((s) => (noArAinda(s.id) ? [s.id] : []));
  const sumidas = todas.filter((s) => !noArAinda(s.id));

  let vistas = escolha.vistas.filter(noArAinda);
  let automatica = escolha.automatica;
  if (voltaram.length) {
    vistas = [...vistas.filter((id) => id !== automatica), ...voltaram]
      .sort((a, b) => ordem.indexOf(a) - ordem.indexOf(b))
      .slice(0, MAXIMO_DE_VISTAS);
    automatica = null;
  }
  if (!vistas.length) {
    vistas = transmissoes.slice(0, 1);
    automatica = sumidas.length ? (vistas[0] ?? null) : null;
  }
  if (!sumidas.length || !automatica || !vistas.includes(automatica)) automatica = null;
  return { ...escolha, vistas, noAr, grande: noAr && escolha.grande, sumidas, ordem, automatica };
}

// Escolher na mão vale mais que a lembrança: nada é reposto depois.
export const ver = (escolha: Escolha, id: string): Escolha => ({
  ...escolha,
  ...SEM_LEMBRANCA,
  vistas: [id],
  grande: false,
});

export function junto(escolha: Escolha, id: string): Escolha {
  if (escolha.vistas.includes(id) || escolha.vistas.length >= MAXIMO_DE_VISTAS) return escolha;
  return { ...escolha, ...SEM_LEMBRANCA, vistas: [...escolha.vistas, id], grande: false };
}

export function tirar(escolha: Escolha, id: string): Escolha {
  if (escolha.vistas.length < 2) return escolha;
  return { ...escolha, ...SEM_LEMBRANCA, vistas: escolha.vistas.filter((v) => v !== id) };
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
