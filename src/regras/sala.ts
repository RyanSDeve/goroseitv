export type Aparelho = 'pc' | 'celular';

export interface Vendo {
  id: string;
  conexao: string; // sorteada por quem assiste, nova a cada tentativa
}

export interface Pessoa {
  id: string;
  apelido: string;
  aparelho: Aparelho;
  desde: number;
  fase: 'sala' | 'fila';
  noAr: null | { desde: number; som: boolean }; // som é sempre false nesta fase (RN-06)
  vendo: readonly Vendo[];
}

export type Sala = readonly Pessoa[];

// Tudo que UMA pessoa pode saber.
export interface Visao {
  voce: { id: string; apelido: string; noAr: boolean };
  transmissoes: { id: string; apelido: string; desde: number; som: boolean }[]; // sem a própria, da mais antiga à mais nova
  plateia: { id: string; apelido: string; conexao: string }[]; // vazia para quem não transmite
}
