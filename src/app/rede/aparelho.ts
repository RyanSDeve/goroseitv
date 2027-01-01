// O que este navegador é, para a sala e para as telas.
import { aparelhoDe } from '../../regras/aparelho';
import type { Aparelho } from '../../regras/sala';

export function aparelhoDoNavegador(): Aparelho {
  const { userAgentData } = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  return aparelhoDe({
    captura: navigator.mediaDevices !== undefined && 'getDisplayMedia' in navigator.mediaDevices,
    mobile: userAgentData?.mobile === true,
    agente: navigator.userAgent,
  });
}
