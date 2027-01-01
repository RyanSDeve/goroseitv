// O apelido fica neste navegador. Com o armazenamento bloqueado, vale só enquanto a página estiver aberta.
import { limparApelido } from '../regras/apelido';

const CHAVE = 'goroseitv.apelido';

export function lerApelido(): string | null {
  try {
    return limparApelido(localStorage.getItem(CHAVE) ?? '');
  } catch {
    return null;
  }
}

export function guardarApelido(apelido: string): void {
  try {
    localStorage.setItem(CHAVE, apelido);
  } catch {
    // Segue só na memória.
  }
}
