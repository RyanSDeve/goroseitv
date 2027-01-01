// Quem está ligado à sala. Tudo mora no anexo de cada socket, porque a memória some na hibernação.
import type { Pessoa, Sala } from '../regras/sala';
import { LIMITES, type Limites, sumidos } from '../regras/vida';

export interface Anexo {
  id: string; // sorteado aqui, nunca lido do cliente
  abriu: number; // quando a ligação abriu
  pessoa: Pessoa | null; // null até o `entrar`
}

export interface Ligacao {
  socket: WebSocket;
  anexo: Anexo;
}

export const lerAnexo = (socket: WebSocket): Anexo | null => socket.deserializeAttachment() as Anexo | null;

// Quem já saiu fica sem anexo, mesmo que o socket ainda apareça em getWebSockets().
export const ligacoes = (ctx: DurableObjectState): Ligacao[] =>
  ctx.getWebSockets().flatMap((socket) => {
    const anexo = lerAnexo(socket);
    return anexo ? [{ socket, anexo }] : [];
  });

export const salaDe = (lista: readonly Ligacao[]): Sala => lista.flatMap(({ anexo }) => anexo.pessoa ?? []);

// Os tempos vêm do ambiente, em segundos; o padrão é o da regra.
export function limitesDe(env: { SEM_SINAL_S?: string; SEM_ENTRAR_S?: string }): Limites {
  const emMs = (valor: string | undefined, padrao: number) => (Number(valor) > 0 ? Number(valor) * 1000 : padrao);
  return { semSinal: emMs(env.SEM_SINAL_S, LIMITES.semSinal), semEntrar: emMs(env.SEM_ENTRAR_S, LIMITES.semEntrar) };
}

// As ligações que passaram do prazo. O `p` é respondido sem acordar o Durable Object; dele só fica a hora.
export function paradas(ctx: DurableObjectState, agora: number, limites: Limites): Ligacao[] {
  const todas = ligacoes(ctx);
  const presencas = todas.map(({ socket, anexo }) => ({
    id: anexo.id,
    // Quem voltou traz o lugar antigo numa ligação nova: sem `p` ainda, vale a mais recente das duas horas.
    ultimoSinal:
      ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? Math.max(anexo.abriu, anexo.pessoa?.desde ?? 0),
    semEntrarDesde: anexo.pessoa ? undefined : anexo.abriu,
  }));
  const ids = new Set(sumidos(presencas, agora, limites));
  return todas.filter(({ anexo }) => ids.has(anexo.id));
}
