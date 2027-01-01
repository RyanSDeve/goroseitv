// ÁREA CRÍTICA: quem pode voltar como quem. O relógio entra por parâmetro.
export const PRAZO_DE_VOLTA_MS = 10 * 60_000;

export interface Registro {
  chave: string; // sorteada pela sala, só a própria pessoa a conhece
  ate: number | null; // null enquanto está ligado; depois de sair, até quando pode voltar
}

export function podeVoltar(registro: Registro | null, { chave, agora }: { chave: string; agora: number }): boolean {
  if (!registro || registro.chave !== chave) return false;
  return registro.ate === null || agora < registro.ate;
}
