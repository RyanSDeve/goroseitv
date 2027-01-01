// Quem transmite, quem vê e o que cada pessoa pode saber. Quem não mudou volta como o mesmo objeto.
import type { EstadoNoAr, Sala, Vendo, Visao } from './sala';

const MAXIMO_DE_VENDO = 4; // o mesmo limite que o protocolo aceita

export type Resposta = { sala: Sala; recusa: null | 'celular' | 'fora-da-sala' };

// RN-17: celular só assiste. Quem está na fila ainda não está na sala.
export function transmitir(sala: Sala, id: string, { som, agora }: { som: boolean; agora: number }): Resposta {
  const pessoa = sala.find((p) => p.id === id);
  if (pessoa?.fase !== 'sala') return { sala, recusa: 'fora-da-sala' };
  if (pessoa.aparelho === 'celular') return { sala, recusa: 'celular' };
  if (pessoa.noAr?.som === som) return { sala, recusa: null };
  const noAr = { desde: pessoa.noAr?.desde ?? agora, som, estado: pessoa.noAr?.estado ?? 'normal' };
  return { sala: sala.map((p) => (p === pessoa ? { ...p, noAr } : p)), recusa: null };
}

// RN-14 e RN-21: só quem está no ar tem imagem para parar.
export function mudarEstado(sala: Sala, id: string, estado: EstadoNoAr): Sala {
  const pessoa = sala.find((p) => p.id === id);
  const noAr = pessoa?.noAr;
  if (!noAr || noAr.estado === estado) return sala;
  return sala.map((p) => (p === pessoa ? { ...p, noAr: { ...noAr, estado } } : p));
}

// RN-13: quem para sai da tela de todos.
export function parar(sala: Sala, id: string): Sala {
  if (!sala.find((p) => p.id === id)?.noAr) return sala;
  return sala.map((p) => {
    const vendo = p.vendo.some((v) => v.id === id) ? p.vendo.filter((v) => v.id !== id) : p.vendo;
    if (p.id === id) return { ...p, noAr: null, vendo };
    return vendo === p.vendo ? p : { ...p, vendo };
  });
}

// A lista inteira é trocada. Só entra quem está no ar, uma vez, e nunca a própria pessoa.
export function assistir(sala: Sala, id: string, pedido: readonly Vendo[]): Sala {
  const pessoa = sala.find((p) => p.id === id);
  if (pessoa?.fase !== 'sala') return sala;
  const noAr = new Set(sala.filter((p) => p.fase === 'sala' && p.noAr && p.id !== id).map((p) => p.id));
  const vendo: Vendo[] = [];
  for (const item of pedido) {
    // `delete` é falso para quem não está no ar e para quem já entrou na lista.
    if (vendo.length < MAXIMO_DE_VENDO && noAr.delete(item.id)) vendo.push({ id: item.id, conexao: item.conexao });
  }
  const igual =
    vendo.length === pessoa.vendo.length &&
    vendo.every((v, i) => v.id === pessoa.vendo[i]?.id && v.conexao === pessoa.vendo[i]?.conexao);
  return igual ? sala : sala.map((p) => (p === pessoa ? { ...p, vendo } : p));
}

// A sala remontada pelo servidor não tem ordem garantida; o id desempata.
const porTempo = (a: { desde: number; id: string }, b: { desde: number; id: string }): number =>
  a.desde - b.desde || (a.id < b.id ? -1 : 1);

// RN-16: a plateia é só de quem transmite; a lista de conectados não sai daqui.
export function visaoPara(sala: Sala, id: string): Visao {
  const pessoa = sala.find((p) => p.id === id);
  const noAr = pessoa?.fase === 'sala' && pessoa.noAr !== null;
  const voce = { id, apelido: pessoa?.apelido ?? '', noAr };
  if (pessoa?.fase !== 'sala') return { voce, transmissoes: [], plateia: [] };

  const transmissoes = sala
    .flatMap((p) =>
      p.fase === 'sala' && p.noAr && p.id !== id
        ? [{ id: p.id, apelido: p.apelido, desde: p.noAr.desde, som: p.noAr.som, estado: p.noAr.estado }]
        : [],
    )
    .sort(porTempo);

  const plateia = noAr
    ? sala
        .filter((p) => p.fase === 'sala' && p.id !== id)
        .sort(porTempo)
        .flatMap((p) => {
          const conexao = p.vendo.find((v) => v.id === id)?.conexao;
          return conexao === undefined ? [] : [{ id: p.id, apelido: p.apelido, conexao }];
        })
    : [];

  return { voce, transmissoes, plateia };
}
