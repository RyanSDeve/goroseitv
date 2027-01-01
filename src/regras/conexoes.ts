// Que conexões de vídeo abrir e fechar. Serve a quem transmite (plateia) e a quem assiste (vendo).
import type { Vendo } from './sala';

const chave = ({ id, conexao }: Vendo): string => JSON.stringify([id, conexao]);

export function diferenca<A extends Vendo, D extends Vendo>(
  atuais: readonly A[],
  desejadas: readonly D[],
): { abrir: D[]; fechar: A[] } {
  const tem = new Set(atuais.map(chave));
  const quer = new Map(desejadas.map((d) => [chave(d), d]));
  return {
    abrir: [...quer].flatMap(([k, d]) => (tem.has(k) ? [] : [d])),
    fechar: atuais.filter((a) => !quer.has(chave(a))),
  };
}
