// ÁREA CRÍTICA: quem pode trocar sinais com quem. Todo sinal passa por aqui (a senha da fase 3 também).
import type { Pessoa, Sala } from './sala';

export interface Envio {
  de: string; // preenchido pelo servidor, nunca lido do cliente
  para: string;
  conexao: string;
}

const serve = (transmissor: Pessoa, espectador: Pessoa, conexao: string): boolean =>
  transmissor.noAr !== null && espectador.vendo.some((v) => v.id === transmissor.id && v.conexao === conexao);

// Só o par transmissor e espectador, naquela tentativa. Qualquer outra coisa é falso.
export function podeSinalizar(sala: Sala, { de, para, conexao }: Envio): boolean {
  if (de === para) return false;
  const a = sala.find((p) => p.id === de);
  const b = sala.find((p) => p.id === para);
  if (a?.fase !== 'sala' || b?.fase !== 'sala') return false;
  return serve(a, b, conexao) || serve(b, a, conexao);
}
