// RN-02: o que vale num apelido. O texto continua sendo texto: quem mostra usa textContent.

const MAXIMO_DE_GRAFEMAS = 20;
const MAXIMO_DE_UNIDADES = 256;

// Controles, quebras de linha, formatação (menos o U+200D), surrogate solto e brancos disfarçados.
const INVISIVEIS = /(?!\u200D)[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}\u3164\u115F\u1160\uFFA0\u2800]/gu;
// O U+200D só fica entre dois emojis, onde forma um terceiro.
const JUNTADOR_SOLTO =
  /(?<!\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)\u200D|\u200D(?!\p{Extended_Pictographic})/gu;
const MARCAS_EMPILHADAS = /(\p{M}{2})\p{M}+/gu;
const ALGO_VISIVEL = /[^\p{M} ]/u;

const segmentador = new Intl.Segmenter();

function cortar(texto: string): string {
  let cortado = '';
  let grafemas = 0;
  for (const { segment } of segmentador.segment(texto)) {
    if (grafemas === MAXIMO_DE_GRAFEMAS || cortado.length + segment.length > MAXIMO_DE_UNIDADES) break;
    cortado += segment;
    grafemas += 1;
  }
  return cortado;
}

const arrumar = (texto: string): string =>
  texto
    .normalize('NFC')
    .replace(INVISIVEIS, '')
    .replace(JUNTADOR_SOLTO, '')
    .replace(MARCAS_EMPILHADAS, '$1')
    .replace(/\s+/gu, ' ')
    .trim();

// O limite cortaria este texto?
export function passouDoLimite(texto: string): boolean {
  const limpo = arrumar(texto);
  return cortar(limpo) !== limpo;
}

export function limparApelido(texto: string): string | null {
  const limpo = arrumar(texto);
  const apelido = cortar(limpo).trimEnd();
  return ALGO_VISIVEL.test(apelido) ? apelido : null;
}
