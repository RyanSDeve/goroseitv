// RN-06: o som é o do que se captura. O rótulo da trilha diz de onde ela vem; ele não é documentado,
// então só vale o formato exato, junto com o tipo de superfície. Na dúvida, sem som.

export type Comando = `som janela ${number}` | 'som tela';

const JANELA = /^window:([1-9]\d{0,9}):\d+$/;
const TELA = /^screen:\d+:\d+$/;

export function comandoDoSom(trilha: MediaStreamTrack): Comando | null {
  const { displaySurface } = trilha.getSettings?.() ?? {};
  if (displaySurface === 'monitor') return TELA.test(trilha.label) ? 'som tela' : null;
  if (displaySurface !== 'window') return null; // aba do navegador e o que não se conhece
  const numero = Number(JANELA.exec(trilha.label)?.[1] ?? 0);
  return numero > 0 && numero <= 0xffffffff ? `som janela ${numero}` : null;
}
