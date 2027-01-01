// As mensagens entre o navegador e a sala. Quem lê só devolve os campos conhecidos.
import type { Aparelho, EstadoNoAr, Vendo, Visao } from './sala';

export const VERSAO = 2;

// Fechamentos do WebSocket. 4003 (removido), 4004 (senha mudou) e 4005 (trancada) ficam para a fase 3.
export const FECHAMENTO = { invalida: 4000, versaoAntiga: 4001, sumiu: 4002, semLugar: 4009 } as const;

const MAXIMO_DE_TEXTO = 65_536;
const MAXIMO_DE_VENDO = 4;
const MAXIMO_NA_SALA = 10;
const ID = /^[A-Za-z0-9-]{1,36}$/;

export interface Candidato {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export type Dados = { descricao: { type: 'offer' | 'answer'; sdp: string } } | { candidato: Candidato };

// ÁREA CRÍTICA: com isto quem caiu pede o próprio lugar. Quem confere é a sala.
export interface Volta {
  id: string;
  chave: string;
}

export type Mensagem =
  | { tipo: 'entrar'; versao: number; apelido: string; aparelho: Aparelho; volta?: Volta }
  | { tipo: 'apelido'; apelido: string }
  | { tipo: 'transmitir'; som: boolean }
  | { tipo: 'estado'; estado: EstadoNoAr }
  | { tipo: 'parar' }
  | { tipo: 'assistir'; vendo: Vendo[] }
  | { tipo: 'sinal'; para: string; conexao: string; dados: Dados };

export type MensagemDaSala =
  | { tipo: 'sala'; visao: Visao }
  | { tipo: 'cheia'; max: number }
  | { tipo: 'chave'; chave: string }
  | { tipo: 'sinal'; de: string; conexao: string; dados: Dados }
  | { tipo: 'recusa'; motivo: string };

type Campos = Record<string, unknown>;

const objeto = (v: unknown): Campos | null =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Campos) : null;
const texto = (v: unknown): v is string => typeof v === 'string';
const numero = (v: unknown): v is number => Number.isFinite(v);
const id = (v: unknown): v is string => texto(v) && ID.test(v);
const estadoNoAr = (v: unknown): v is EstadoNoAr => v === 'normal' || v === 'parada' || v === 'espera';

function abrir(recebido: string): Campos | null {
  if (recebido.length > MAXIMO_DE_TEXTO) return null;
  try {
    return objeto(JSON.parse(recebido));
  } catch {
    return null;
  }
}

function lista<T>(v: unknown, maximo: number, ler: (campos: Campos) => T | null): T[] | null {
  if (!Array.isArray(v) || v.length > maximo) return null;
  const itens: T[] = [];
  for (const bruto of v) {
    const campos = objeto(bruto);
    const item = campos && ler(campos);
    if (!item) return null;
    itens.push(item);
  }
  return itens;
}

function lerCandidato(v: unknown): Candidato | null {
  const c = objeto(v);
  if (!c || !texto(c.candidate)) return null;
  const candidato: Candidato = { candidate: c.candidate };
  const { sdpMid, sdpMLineIndex, usernameFragment } = c;
  if (sdpMid !== undefined) {
    if (sdpMid !== null && !texto(sdpMid)) return null;
    candidato.sdpMid = sdpMid;
  }
  if (sdpMLineIndex !== undefined) {
    if (sdpMLineIndex !== null && !numero(sdpMLineIndex)) return null;
    candidato.sdpMLineIndex = sdpMLineIndex;
  }
  if (usernameFragment !== undefined) {
    if (usernameFragment !== null && !texto(usernameFragment)) return null;
    candidato.usernameFragment = usernameFragment;
  }
  return candidato;
}

// Uma descrição ou um candidato, nunca os dois.
function lerDados(v: unknown): Dados | null {
  const dados = objeto(v);
  if (!dados || (dados.descricao === undefined) === (dados.candidato === undefined)) return null;
  if (dados.candidato !== undefined) {
    const candidato = lerCandidato(dados.candidato);
    return candidato && { candidato };
  }
  const { type, sdp } = objeto(dados.descricao) ?? {};
  if ((type !== 'offer' && type !== 'answer') || !texto(sdp)) return null;
  return { descricao: { type, sdp } };
}

const lerVendo = (c: Campos): Vendo | null => (id(c.id) && id(c.conexao) ? { id: c.id, conexao: c.conexao } : null);

export function lerDoNavegador(recebido: string): Mensagem | null {
  const m = abrir(recebido);
  if (!m) return null;
  switch (m.tipo) {
    case 'entrar': {
      // A versão passa como veio: quem compara é a sala, para fechar com 4001 e não com 4000.
      const { versao, apelido, aparelho } = m;
      if (!numero(versao) || !texto(apelido) || (aparelho !== 'pc' && aparelho !== 'celular')) return null;
      if (m.volta === undefined) return { tipo: 'entrar', versao, apelido, aparelho };
      const volta = objeto(m.volta);
      if (!volta || !id(volta.id) || !id(volta.chave)) return null;
      return { tipo: 'entrar', versao, apelido, aparelho, volta: { id: volta.id, chave: volta.chave } };
    }
    case 'apelido':
      return texto(m.apelido) ? { tipo: 'apelido', apelido: m.apelido } : null;
    case 'transmitir':
      return typeof m.som === 'boolean' ? { tipo: 'transmitir', som: m.som } : null;
    case 'estado':
      return estadoNoAr(m.estado) ? { tipo: 'estado', estado: m.estado } : null;
    case 'parar':
      return { tipo: 'parar' };
    case 'assistir': {
      const vendo = lista(m.vendo, MAXIMO_DE_VENDO, lerVendo);
      return vendo && { tipo: 'assistir', vendo };
    }
    case 'sinal': {
      const { para, conexao } = m;
      const dados = lerDados(m.dados);
      return id(para) && id(conexao) && dados ? { tipo: 'sinal', para, conexao, dados } : null;
    }
    default:
      return null;
  }
}

function lerVisao(v: unknown): Visao | null {
  const visao = objeto(v);
  const voce = objeto(visao?.voce);
  if (!visao || !voce || !id(voce.id) || !texto(voce.apelido) || typeof voce.noAr !== 'boolean') return null;
  const transmissoes = lista(visao.transmissoes, MAXIMO_NA_SALA, (t) =>
    id(t.id) && texto(t.apelido) && numero(t.desde) && typeof t.som === 'boolean' && estadoNoAr(t.estado)
      ? { id: t.id, apelido: t.apelido, desde: t.desde, som: t.som, estado: t.estado }
      : null,
  );
  const plateia = lista(visao.plateia, MAXIMO_NA_SALA, (p) =>
    id(p.id) && texto(p.apelido) && id(p.conexao) ? { id: p.id, apelido: p.apelido, conexao: p.conexao } : null,
  );
  if (!transmissoes || !plateia) return null;
  return { voce: { id: voce.id, apelido: voce.apelido, noAr: voce.noAr }, transmissoes, plateia };
}

export function lerDaSala(recebido: string): MensagemDaSala | null {
  const m = abrir(recebido);
  if (!m) return null;
  switch (m.tipo) {
    case 'sala': {
      const visao = lerVisao(m.visao);
      return visao && { tipo: 'sala', visao };
    }
    case 'chave':
      return id(m.chave) ? { tipo: 'chave', chave: m.chave } : null;
    case 'cheia':
      return numero(m.max) ? { tipo: 'cheia', max: m.max } : null;
    case 'sinal': {
      const { de, conexao } = m;
      const dados = lerDados(m.dados);
      return id(de) && id(conexao) && dados ? { tipo: 'sinal', de, conexao, dados } : null;
    }
    case 'recusa':
      return texto(m.motivo) ? { tipo: 'recusa', motivo: m.motivo } : null;
    default:
      return null;
  }
}
