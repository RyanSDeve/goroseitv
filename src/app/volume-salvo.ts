// O volume de quem assiste, de 0 a 1. Fica só neste navegador.
const CHAVE = 'volume';

export function lerVolume(): number {
  try {
    const salvo = localStorage.getItem(CHAVE);
    const volume = salvo === null ? 1 : Number(salvo);
    return volume >= 0 && volume <= 1 ? volume : 1;
  } catch {
    return 1;
  }
}

export function guardarVolume(volume: number): void {
  try {
    localStorage.setItem(CHAVE, String(volume));
  } catch {
    // Sem armazenamento, vale só enquanto a página estiver aberta.
  }
}
