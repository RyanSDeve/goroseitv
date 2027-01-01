// Quem está ligado à sala. Tudo mora no anexo de cada socket, porque a memória some na hibernação.
import type { Pessoa, Sala } from '../regras/sala';

export interface Anexo {
  id: string; // sorteado aqui, nunca lido do cliente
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
