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
import { somDoAjudante } from '../som/ligacao-do-som';
import { atualizar as ouvirAgora, INICIAL as NINGUEM, type Ouvir, ouvido, trocar } from '../../regras/ouvir';
import type { MensagemDaSala } from '../../regras/protocolo';
import type { Visao } from '../../regras/sala';
import { aoEsconder, criarEspectador, type OpcoesDoEspectador } from './espectador';
import type { Fonte } from './fonte';
import { criarTransmissor, type OpcoesDoTransmissor } from './transmissor';

export type OpcoesDoVideo = OpcoesDoEspectador & OpcoesDoTransmissor & { documento: Document };

export type Video = ReturnType<typeof criarVideo>;

export function criarVideo(opcoes: OpcoesDoVideo) {
  const { aoMudar = () => {} } = opcoes;
  // O "Parar de compartilhar" do navegador não passa por `parar`: o ajudante é solto aqui também.
  const transmissor = criarTransmissor({
    ...opcoes,
    aoMudar: () => {
      if (!transmissor.ativo()) somDeFora.parar();
      aoMudar();
    },
  });
  const somDeFora = somDoAjudante({
    aplicar: (faixa) => {
      transmissor.som(faixa);
      aoMudar();
    },
  });
  const espectador = criarEspectador(opcoes);
  let escolha: Escolha = INICIAL;
  let transmissoes: Visao['transmissoes'] = [];
  let eu: string | null = null;

  // Um vídeo com som por vez (RN-06). A própria tela nunca está entre as vistas.
  let som: Ouvir = NINGUEM;
  const vistasComSom = () =>
    espectador.vistas().map(({ id }) => ({ id, som: transmissoes.some((t) => t.id === id && t.som) }));
  const telaInteiraComSom = () =>
    transmissor.comSom() && transmissor.midia()?.getVideoTracks()[0]?.getSettings?.().displaySurface === 'monitor';
  const oQueSeOuve = () => ({ vistas: vistasComSom(), eu: eu ?? '', telaInteiraComSom: telaInteiraComSom() });

  function escolher(nova: Escolha): void {
    escolha = nova;
    espectador.pedir(pedido(escolha));
    som = ouvirAgora(som, vistasComSom());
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
    async transmitir(fonte: Fonte): Promise<boolean> {
      const no = await transmissor.iniciar(fonte);
      const [imagem] = transmissor.midia()?.getVideoTracks() ?? [];
      if (no && imagem) somDeFora.comecar(imagem);
      return no;
    },
    parar(): void {
      somDeFora.parar();
      transmissor.parar();
    },
    qualidade: transmissor.qualidade,
    tampar(sim: boolean): void {
      tampada = sim;
      conferir();
    },
    transmitindo: () => transmissor.ativo(),
    som: (faixa: MediaStreamTrack | null) => transmissor.som(faixa),
    comSom: () => transmissor.comSom(),
    ouvido: () => ouvido(som, oQueSeOuve()),
    telaInteiraComSom,
    trocarSom(id: string): void {
      som = trocar(som, id, oQueSeOuve());
      aoMudar();
    },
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
