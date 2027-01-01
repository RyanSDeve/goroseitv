// Quem sumiu. Os tempos e o relógio entram por parâmetro.
export interface Presenca {
  id: string;
  ultimoSinal: number;
  semEntrarDesde?: number; // quando a ligação abriu; só enquanto não mandou `entrar`
}

export interface Limites {
  semSinal: number;
  semEntrar: number;
}

export const LIMITES: Limites = { semSinal: 45_000, semEntrar: 15_000 };

// Antes do `entrar`, dar sinal não adia nada: ligação parada não pode ocupar lugar.
export function sumidos(presencas: readonly Presenca[], agora: number, limites: Limites = LIMITES): string[] {
  return presencas
    .filter((p) =>
      p.semEntrarDesde === undefined
        ? agora - p.ultimoSinal >= limites.semSinal
        : agora - p.semEntrarDesde >= limites.semEntrar,
    )
    .map((p) => p.id);
}
