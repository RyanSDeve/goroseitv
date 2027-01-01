// O vídeo da sala: junta os dois lados com a escolha do que ver. Só uma visão nova abre ou fecha conexões.
import {
  atualizar,
  type Escolha,
  esconder,
  INICIAL,
  junto,
  maior,
  menor,
  mostrar,
  pedido,
  propriaGrande,
  tirar,
  ver,
} from '../../regras/escolha';
import type { MensagemDaSala } from '../../regras/protocolo';
import type { Visao } from '../../regras/sala';
import { aoEsconder, criarEspectador, type OpcoesDoEspectador } from './espectador';
import type { Fonte } from './fonte';
import { criarTransmissor, type OpcoesDoTransmissor } from './transmissor';

export type OpcoesDoVideo = OpcoesDoEspectador & OpcoesDoTransmissor & { documento: Document };

export type Video = ReturnType<typeof criarVideo>;

export function criarVideo(opcoes: OpcoesDoVideo) {
  const { aoMudar = () => {} } = opcoes;
  const transmissor = criarTransmissor(opcoes);
  const espectador = criarEspectador(opcoes);
  let escolha: Escolha = INICIAL;
  let transmissoes: Visao['transmissoes'] = [];
  let eu: string | null = null;

  function escolher(nova: Escolha): void {
    escolha = nova;
    espectador.pedir(pedido(escolha));
    aoMudar();
  }

  // Escondida é a aba ou o vídeo coberto por outra tela: nos dois casos, nada é pedido (RN-04).
  let abaEscondida = false;
  let tampada = false;
  const conferir = () => escolher(abaEscondida || tampada ? esconder(escolha) : mostrar(escolha));
  aoEsconder(opcoes.documento, (escondida) => {
    abaEscondida = escondida;
    conferir();
  });

  // Na fila ou sem lugar: nada é pedido nem enviado. A captura segue até a pessoa parar.
  function foraDaSala(): void {
    espectador.esquecer();
    transmissor.atualizar([]);
    transmissoes = [];
    aoMudar();
  }

  return {
    foraDaSala,
    reanunciar: () => espectador.reanunciar(),
    mensagem(mensagem: MensagemDaSala): void {
      if (mensagem.tipo === 'sinal') {
        transmissor.sinal(mensagem.de, mensagem.conexao, mensagem.dados);
        espectador.sinal(mensagem.de, mensagem.conexao, mensagem.dados);
      } else if (mensagem.tipo === 'sala') {
        const { voce, plateia } = mensagem.visao;
        // Com id novo, a sala não sabe mais o que esta pessoa pedia.
        if (eu !== null && eu !== voce.id) espectador.esquecer();
        eu = voce.id;
        transmissoes = mensagem.visao.transmissoes;
        transmissor.atualizar(plateia);
        const noArAgora = { transmissoes: transmissoes.map((t) => t.id), noAr: voce.noAr, agora: Date.now() };
        escolher(atualizar(escolha, noArAgora));
      } else if (mensagem.tipo === 'cheia') {
        foraDaSala();
      }
    },
    transmitir: (fonte: Fonte) => transmissor.iniciar(fonte),
    parar: () => transmissor.parar(),
    tampar(sim: boolean): void {
      tampada = sim;
      conferir();
    },
    transmitindo: () => transmissor.ativo(),
    som: (faixa: MediaStreamTrack | null) => transmissor.som(faixa),
    comSom: () => transmissor.comSom(),
    // Com a própria tela grande, clicar no que já via volta como estava (RN-16).
    ver: (id: string) => escolher(propriaGrande(escolha) && escolha.vistas.includes(id) ? menor(escolha) : ver(escolha, id)),
    maior: () => escolher(maior(escolha)),
    menor: () => escolher(menor(escolha)),
    grande: () => propriaGrande(escolha),
    minha: () => transmissor.midia(),
    junto: (id: string) => escolher(junto(escolha, id)),
    tirar: (id: string) => escolher(tirar(escolha, id)),
    tentarDeNovo: (id: string) => espectador.tentarDeNovo(id),
    transmissoes: () => transmissoes,
    vistas: () => espectador.vistas(),
    envios: () => transmissor.envios(),
    fraca: () => transmissor.fraca(),
  };
}
