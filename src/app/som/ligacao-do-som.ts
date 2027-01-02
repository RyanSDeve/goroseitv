// Liga o ajudante à transmissão: janela e tela pedem o som dele; a aba já vem com o do navegador.
import { abrirSoquete, comPermissao, criarAjudante, criarSaida, type Opcoes } from './ajudante';
import { comandoDoSom } from './origem';

type Saida = Awaited<ReturnType<typeof criarSaida>>;
type Ajudante = Pick<ReturnType<typeof criarAjudante>, 'pedir' | 'parar'>;

export interface OpcoesDoSom {
  aplicar: (faixa: MediaStreamTrack | null) => void;
  criarAjudante?: (opcoes: Opcoes) => Ajudante;
  criarSaida?: () => Promise<Saida>;
}

export function somDoAjudante({
  aplicar,
  criarAjudante: novoAjudante = criarAjudante,
  criarSaida: novaSaida,
}: OpcoesDoSom) {
  // Sem áudio no navegador não há o que fazer com o som: nem se procura o ajudante.
  const montarSaida =
    novaSaida ??
    (typeof AudioContext === 'undefined' ? null : async () => criarSaida(new AudioContext({ sampleRate: 48_000 })));
  let saida: Promise<Saida | null> | null = null;
  let pronta: Saida | null = null;
  let ligado = false;

  const ajudante = novoAjudante({
    abrir: abrirSoquete,
    permitido: comPermissao,
    aoSom: (pcm) => pronta?.tocar(pcm),
    aoMudar: ({ som }) => {
      const agora = som === 'ligado';
      if (agora === ligado) return;
      ligado = agora;
      if (!agora) return aplicar(null);
      saida?.then((s) => {
        if (s && ligado) aplicar(s.faixa);
      });
    },
  });

  function fechar(): void {
    const atual = saida;
    saida = null;
    pronta = null;
    ligado = false;
    atual?.then((s) => s?.fechar());
  }

  return {
    comecar(video: MediaStreamTrack): void {
      const comando = comandoDoSom(video);
      if (!comando || !montarSaida) return;
      if (!saida) {
        const nova: Promise<Saida | null> = montarSaida()
          .then((s) => {
            if (saida === nova) pronta = s;
            return s;
          })
          .catch(() => null); // sem saída de áudio, vai só a imagem
        saida = nova;
      }
      ajudante.pedir(comando);
    },
    parar(): void {
      ajudante.parar();
      fechar();
    },
  };
}
