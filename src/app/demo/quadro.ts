// Um quadro da página dos quatro: `/?pessoa=Kaio&falso=moba` entra como essa pessoa, com o jogo inventado no lugar da tela.
import { limparApelido } from '../../regras/apelido';
import type { Fonte } from '../video/fonte';
import { ehJogo, fonteFalsa } from './fonte-falsa';

export function pessoaDoQuadro(endereco: string): { apelido: string; fonte?: () => Fonte } | null {
  const pedido = new URLSearchParams(endereco);
  const apelido = limparApelido(pedido.get('pessoa') ?? '');
  if (!apelido) return null;
  const jogo = pedido.get('falso');
  return { apelido, fonte: ehJogo(jogo) ? () => fonteFalsa(jogo) : undefined };
}
