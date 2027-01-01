// RN-17: celular só assiste. O que o navegador diz de si entra por parâmetro.
import type { Aparelho } from './sala';

export function aparelhoDe({ captura, mobile, agente }: { captura: boolean; mobile: boolean; agente: string }): Aparelho {
  return !captura || mobile || /Android|iPhone|iPad/.test(agente) ? 'celular' : 'pc';
}
