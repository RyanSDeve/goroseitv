// Modo demo: as telas com dados inventados, sem servidor. `?cena=entrada&nome=w`.
import { entrada } from '../telas/entrada';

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
  if (cena === 'entrada') entrada(raiz, { valor: nome, aoEntrar: () => {} });
  else return false;
  return true;
}
