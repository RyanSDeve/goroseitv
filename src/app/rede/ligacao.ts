// A ligação com a sala: entra, entrega o que chega conferido e volta sozinha quando cai.
// O vídeo é direto entre as pessoas e não passa por aqui: só uma visão nova abre ou fecha conexões.
import { FECHAMENTO, lerDaSala, type Mensagem, type MensagemDaSala, VERSAO } from '../../regras/protocolo';
import type { Aparelho } from '../../regras/sala';

const ESPERAS_S = [1, 2, 4, 8, 10];
const ABERTO = 1;

export interface Soquete {
  readonly readyState: number;
  send(texto: string): void;
  close(codigo?: number): void;
  onopen: (() => void) | null;
  onmessage: ((evento: { data: unknown }) => void) | null;
  onclose: ((evento: { code: number }) => void) | null;
}

// `parada` não tenta de novo; `caiu` está tentando voltar.
export type Estado = 'ligada' | 'caiu' | 'parada';

export interface Opcoes {
  abrir: () => Soquete;
  janela: EventTarget; // de onde vêm `pagehide` e `pageshow`
  apelido: string;
  aparelho: Aparelho;
  aoMensagem: (mensagem: MensagemDaSala) => void;
  aoEstado: (estado: Estado, codigo?: number) => void;
  aoVersaoAntiga: () => void;
  transmitindo?: () => boolean; // a captura segue viva
}

export function ligar(opcoes: Opcoes) {
  let { apelido } = opcoes;
  let socket: Soquete | null = null;
  let tentativas = 0;
  let volta: ReturnType<typeof setTimeout> | undefined;
  let anunciar = false;

  const enviar = (mensagem: Mensagem) => {
    if (socket?.readyState === ABERTO) socket.send(JSON.stringify(mensagem));
  };

  function receber(dado: unknown) {
    const mensagem = typeof dado === 'string' ? lerDaSala(dado) : null;
    if (!mensagem) return;
    if (mensagem.tipo === 'sala' || mensagem.tipo === 'cheia') {
      tentativas = 0;
      opcoes.aoEstado('ligada');
    }
    // A sala só aceita `transmitir` de quem está dentro: espera o primeiro retrato.
    if (mensagem.tipo === 'sala' && anunciar) {
      anunciar = false;
      if (!mensagem.visao.voce.noAr && opcoes.transmitindo?.()) enviar({ tipo: 'transmitir', som: false });
    }
    opcoes.aoMensagem(mensagem);
  }

  function fechou(codigo: number) {
    socket = null;
    if (codigo === FECHAMENTO.versaoAntiga) opcoes.aoVersaoAntiga();
    else if (codigo === FECHAMENTO.invalida || codigo === FECHAMENTO.semLugar) opcoes.aoEstado('parada', codigo);
    else {
      opcoes.aoEstado('caiu');
      const espera = ESPERAS_S[Math.min(tentativas, ESPERAS_S.length - 1)] as number;
      tentativas += 1;
      volta = setTimeout(abrir, espera * 1000);
    }
  }

  function abrir() {
    const novo = opcoes.abrir();
    socket = novo;
    novo.onopen = () => {
      anunciar = true;
      enviar({ tipo: 'entrar', versao: VERSAO, apelido, aparelho: opcoes.aparelho });
    };
    novo.onmessage = ({ data }) => {
      if (socket === novo) receber(data);
    };
    novo.onclose = ({ code }) => {
      if (socket === novo) fechou(code);
    };
  }

  // Guardada no cache de voltar do navegador, a página não pode continuar na sala.
  opcoes.janela.addEventListener('pagehide', () => {
    clearTimeout(volta);
    const velho = socket;
    socket = null;
    velho?.close(1000);
  });
  opcoes.janela.addEventListener('pageshow', (evento) => {
    if ((evento as PageTransitionEvent).persisted && !socket) abrir();
  });

  abrir();

  return {
    enviar,
    trocarApelido(novo: string) {
      apelido = novo;
      enviar({ tipo: 'apelido', apelido });
    },
    // O sinal de vida; a sala responde `q` sem acordar.
    tique() {
      if (socket?.readyState === ABERTO) socket.send('p');
    },
  };
}
