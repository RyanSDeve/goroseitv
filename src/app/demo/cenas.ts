// Modo demo: as telas com dados inventados, sem servidor. `?cena=entrada&nome=w`.
import { cheia } from '../telas/cheia';
import { entrada } from '../telas/entrada';
import { avisar } from '../telas/pecas';
import { vazia } from '../telas/vazia';

const NOMES: Record<string, string> = {
  w: 'W'.repeat(20),
  jo: 'Jô',
  emoji: '🎮🔥 Téo 🌽',
  leo: 'LEOAAAAAAAAAAAO',
  nina: 'xX_NinaGamer_Xx',
};

export function abrirCena(raiz: HTMLElement, endereco: string): boolean {
  const pedido = new URLSearchParams(endereco);
  const cena = pedido.get('cena');
  const nome = NOMES[pedido.get('nome') ?? ''] ?? '';
  const eu = { apelido: nome || 'Ryan', aoTrocar: () => {} };
  if (cena === 'entrada') entrada(raiz, { valor: nome, aoEntrar: () => {} });
  else if (cena === 'vazia') vazia(raiz, eu);
  else if (cena === 'queda') avisar(vazia(raiz, eu), 'Sem conexão. Tentando voltar…');
  else if (cena === 'cheia') cheia(raiz);
  else return false;
  return true;
}
