// A qualidade escolhida fica neste navegador. Com o armazenamento bloqueado, vale só enquanto a página estiver aberta.
import { lerQualidade, type Qualidade } from '../regras/qualidade';

const CHAVE = 'goroseitv.transmissao';

export function lerQualidadeSalva(): Qualidade {
  try {
    return lerQualidade(localStorage.getItem(CHAVE));
  } catch {
    return lerQualidade(null);
  }
}

export function guardarQualidade(qualidade: Qualidade): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(qualidade));
  } catch {
    // Segue só na memória.
  }
}
