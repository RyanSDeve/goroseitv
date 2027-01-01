// Um vídeo com som por vez. Ver outro leva o som; fechar passa ao que ficou.
export interface Vista {
  id: string;
  som: boolean;
}

export interface Ouvir {
  ordem: readonly string[]; // as abertas, da que mais quer ser ouvida à que menos quer
  calado: boolean; // a pessoa desligou o som no botão
}

export const INICIAL: Ouvir = { ordem: [], calado: false };

// A cada mudança na tela. Quem acabou de abrir vai à frente; quem tem ou não som não mexe na ordem.
export function atualizar(estado: Ouvir, vistas: readonly Vista[]): Ouvir {
  const abertas = vistas.map((v) => v.id);
  const novas = abertas.filter((id) => !estado.ordem.includes(id)).reverse();
  const ordem = [...novas, ...estado.ordem.filter((id) => abertas.includes(id))];
  const igual = ordem.length === estado.ordem.length && ordem.every((id, i) => id === estado.ordem[i]);
  return igual ? estado : { ...estado, ordem };
}

export interface Tela {
  vistas: readonly Vista[];
  eu: string;
  telaInteiraComSom: boolean;
}

export function ouvido({ ordem, calado }: Ouvir, { vistas, eu, telaInteiraComSom }: Tela): string | null {
  // Com a tela inteira no ar com som, o que se ouvisse aqui voltaria em laço para os outros.
  if (calado || telaInteiraComSom) return null;
  // A própria tela é sempre muda.
  return ordem.find((id) => id !== eu && vistas.some((v) => v.id === id && v.som)) ?? null;
}

// O botão de som de uma vista: desliga na que se ouve, leva o som para qualquer outra.
export function trocar(estado: Ouvir, id: string, tela: Tela): Ouvir {
  if (id === tela.eu) return estado;
  if (ouvido(estado, tela) === id) return { ...estado, calado: true };
  return { ordem: [id, ...estado.ordem.filter((v) => v !== id)], calado: false };
}
