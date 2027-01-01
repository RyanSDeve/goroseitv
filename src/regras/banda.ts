// RN-15: o bitrate é automático. Mede o que sai para cada espectador e divide o upload entre eles.
// Todos os valores em bits por segundo; `agora` e `volta` em milissegundos.

export interface Medida {
  id: string;
  enviado?: number; // o que saiu desde a leitura anterior
  disponivel?: number; // `availableOutgoingBitrate`
  perda?: number; // de 0 a 1
  volta?: number; // ida e volta
}

export interface Estado {
  teto: number; // por pessoa, o da qualidade escolhida
  orcamento: number | null; // o total que o upload aguenta; null enquanto nunca apertou
  apertos: number; // leituras seguidas com todos apertados
  calmaDesde: number | null;
  subiu: number | null;
  tetos: Readonly<Record<string, number>>; // o que cada um recebeu na última leitura
  menorVolta: Readonly<Record<string, number>>;
}

const MINIMO = 1_000_000;
const LEITURAS_PARA_CORTAR = 2;
const CALMA_MS = 10_000;
const ENTRE_SUBIDAS_MS = 5_000;

export const iniciar = (teto: number): Estado => ({
  teto,
  orcamento: null,
  apertos: 0,
  calmaDesde: null,
  subiu: null,
  tetos: {},
  menorVolta: {},
});

// Os tetos dados valiam para a qualidade antiga: a leitura seguinte não compara com eles.
export const mudarTeto = (estado: Estado, teto: number): Estado => ({ ...estado, teto, tetos: {}, apertos: 0 });

// Quem ainda não tinha teto acabou de entrar: a estimativa dele ainda está subindo.
function apertado({ id, disponivel, perda, volta }: Medida, { tetos, menorVolta }: Estado): boolean {
  const teto = tetos[id];
  if (teto === undefined) return false;
  const menor = menorVolta[id];
  return (
    (disponivel !== undefined && disponivel < teto * 0.9) ||
    (perda !== undefined && perda > 0.05) ||
    (volta !== undefined && menor !== undefined && volta > menor + 150)
  );
}

// O que está saindo; quem veio sem a medida conta como a média dos outros.
function saindo(medidas: readonly Medida[]): number | null {
  const lidos = medidas.flatMap((m) => (m.enviado === undefined ? [] : [m.enviado]));
  if (!lidos.length) return null;
  return (lidos.reduce((soma, n) => soma + n, 0) / lidos.length) * medidas.length;
}

export function dividir(estado: Estado, medidas: readonly Medida[], agora: number) {
  const n = medidas.length;
  if (!n) {
    const vazio: Estado = { ...estado, apertos: 0, calmaDesde: null, subiu: null, tetos: {}, menorVolta: {} };
    return { estado: vazio, tetos: vazio.tetos, fraca: false };
  }

  const cheio = estado.teto * n;
  let { orcamento, apertos, calmaDesde, subiu } = estado;

  // Todos apertados: é o upload de quem transmite. Só alguns: é a internet deles, e ninguém mais paga.
  if (medidas.every((m) => apertado(m, estado))) {
    apertos += 1;
    calmaDesde = agora;
    subiu = null;
    if (apertos >= LEITURAS_PARA_CORTAR) {
      const atual = Math.min(orcamento ?? cheio, cheio);
      orcamento = Math.min(atual, Math.round((saindo(medidas) ?? atual) * 0.85));
      apertos = 0;
    }
  } else {
    apertos = 0;
    calmaDesde ??= agora;
    const daVez = agora - calmaDesde >= CALMA_MS && (subiu === null || agora - subiu >= ENTRE_SUBIDAS_MS);
    if (orcamento !== null && daVez) {
      const maior = Math.round(Math.max(Math.min(orcamento, cheio), MINIMO * n) * 1.1);
      orcamento = maior < cheio ? maior : null;
      subiu = agora;
    }
  }

  const parte = Math.min(estado.teto, Math.max(MINIMO, Math.round((orcamento ?? cheio) / n)));
  const tetos = Object.fromEntries(medidas.map((m) => [m.id, parte]));
  const menorVolta = Object.fromEntries(
    medidas.flatMap(({ id, volta }) => {
      const vistas = [estado.menorVolta[id], volta].filter((v) => v !== undefined);
      return vistas.length ? [[id, Math.min(...vistas)]] : [];
    }),
  );

  const novo: Estado = { teto: estado.teto, orcamento, apertos, calmaDesde, subiu, tetos, menorVolta };
  return { estado: novo, tetos, fraca: orcamento !== null && orcamento < cheio };
}
