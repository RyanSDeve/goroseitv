// Modo demo: as telas com dados inventados, sem servidor. `?cena=entrada&nome=w`.
import { assistir, type Vista } from '../telas/assistir';
import { cheia } from '../telas/cheia';
import { saiu } from '../telas/noar';
import { entrada } from '../telas/entrada';
import { avisar } from '../telas/pecas';
import { vazia } from '../telas/vazia';
import { CORES, fonteFalsa, type Jogo } from './fonte-falsa';

const NOMES: Record<string, string> = {
  w: 'W'.repeat(20),
  jo: 'Jô',
  emoji: '🎮🔥 Téo 🌽',
  leo: 'LEOAAAAAAAAAAAO',
  nina: 'xX_NinaGamer_Xx',
};

const SEM_CONEXAO = 'Sem conexão. Tentando voltar…';
const JOGOS = Object.keys(CORES) as Jogo[];
const GENTE = [NOMES.leo as string, 'Kaio', NOMES.nina as string, 'Téo'];

// Quantos estão no ar e quantos desses aparecem.
const NO_AR: Record<string, [number, number]> = {
  um: [1, 1],
  dois: [2, 2],
  quatro: [4, 4],
  falhou: [2, 1],
  'queda-ar': [2, 1],
  noar: [2, 1],
  'noar-so': [0, 0],
};

const NADA = () => {};

function cenaNoAr(raiz: HTMLElement, cena: string, eu: { apelido: string; aoTrocar: () => void }, nome: string): void {
  const [noAr, vendo] = NO_AR[cena] as [number, number];
  const transmissoes = GENTE.slice(0, noAr).map((g, i) => ({ id: `${i}`, apelido: i === 0 && nome ? nome : g, som: false, estado: 'normal' as const }));
  const vistas: Vista[] = transmissoes
    .slice(0, vendo)
    .map(({ id }) => ({ id, estado: cena === 'falhou' ? 'falhou' : 'vendo', midia: null }));
  const meu = cena.startsWith('noar')
    ? {
        midia: null as MediaStream | null,
        // Quem assiste: os mesmos do desenho, ou ninguém.
        plateia: cena === 'noar' ? transmissoes.map((t) => t.apelido) : [],
        grande: cena === 'noar-so',
      }
    : null;
  const tela = assistir(raiz, eu, { ver: NADA, junto: NADA, tirar: NADA, tentarDeNovo: NADA, transmitir: NADA });
  const desenhar = () => tela.desenhar({ transmissoes, vistas, noAr: meu });
  desenhar();
  if (cena === 'queda-ar') avisar(tela.tela, SEM_CONEXAO);
  if (meu) {
    fonteFalsa('fazenda')
      .iniciar()
      .then((midia) => {
        meu.midia = midia;
        desenhar();
      });
  }
  for (const [i, vista] of vistas.entries()) {
    fonteFalsa(JOGOS[i] as Jogo)
      .iniciar()
      .then((midia) => {
        vista.midia = midia;
        desenhar();
      });
  }
}

export function abrirCena(raiz: HTMLElement, endereco: string): boolean {
  const pedido = new URLSearchParams(endereco);
  const cena = pedido.get('cena');
  const nome = NOMES[pedido.get('nome') ?? ''] ?? '';
  const eu = { apelido: nome || 'Ryan', aoTrocar: () => {} };
  if (cena === 'entrada') entrada(raiz, { valor: nome, aoEntrar: () => {} });
  else if (cena === 'vazia') vazia(raiz, eu, () => {});
  else if (cena === 'queda') avisar(vazia(raiz, eu, () => {}), SEM_CONEXAO);
  else if (cena === 'saiu') saiu(raiz, eu, { aoVoltar: NADA, aoTransmitir: NADA });
  else if (cena && Object.hasOwn(NO_AR, cena)) cenaNoAr(raiz, cena, eu, nome);
  else if (cena === 'cheia') cheia(raiz);
  else return false;
  return true;
}
