// A ligação com a sala: entra, entrega o que chega conferido e volta sozinha quando cai.
// Quem volta pede o mesmo lugar com a chave, que fica só aqui na memória: nem guardada, nem entregue à página.
// O vídeo é direto entre as pessoas e não passa por aqui: só uma visão nova abre ou fecha conexões.
import { FECHAMENTO, lerDaSala, type Mensagem, type MensagemDaSala, VERSAO } from '../../regras/protocolo';
import type { Aparelho } from '../../regras/sala';

const ESPERAS_S = [1, 2, 4, 8, 10];
const ABERTO = 1;
const SILENCIO_MS = 35_000; // sem `q` nem outra mensagem, a ligação morreu sem fechar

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
  janela: EventTarget; // de onde vêm `pagehide`, `pageshow` e `online`
  apelido: string;
  aparelho: Aparelho;
  aoMensagem: (mensagem: MensagemDaSala) => void;
  aoEstado: (estado: Estado, codigo?: number) => void;
  aoVersaoAntiga: () => void;
  transmitindo?: () => boolean; // a captura segue viva
  comSom?: () => boolean; // e com som
  aoVoltar?: () => void; // de volta à sala depois de uma queda: dizer o que se vê
}

export function ligar(opcoes: Opcoes) {
  let { apelido } = opcoes;
  let socket: Soquete | null = null;
  let tentativas = 0;
  let volta: ReturnType<typeof setTimeout> | undefined;
  let anunciar = false;
  let velho: Soquete | null = null; // ainda aberto enquanto o novo não responde
  let eu: string | null = null;
  let chave: string | null = null;
  let esteve = false; // já esteve na sala: o retrato seguinte é de uma volta
  let parada = false; // a sala disse para não insistir
  let guardada = false; // a página está no cache de voltar
  let silencio: ReturnType<typeof setTimeout> | undefined;
  let ouviu = 0;

  const enviar = (mensagem: Mensagem) => {
    if (socket?.readyState === ABERTO) socket.send(JSON.stringify(mensagem));
  };

  function soltarVelho() {
    velho?.close(1000);
    velho = null;
  }

  function receber(dado: unknown) {
    const mensagem = typeof dado === 'string' ? lerDaSala(dado) : null;
    if (!mensagem) return;
    if (mensagem.tipo === 'chave') {
      chave = mensagem.chave;
      return;
    }
    if (mensagem.tipo === 'sala' || mensagem.tipo === 'cheia') {
      tentativas = 0;
      soltarVelho();
      opcoes.aoEstado('ligada');
    }
    // A sala só aceita pedidos de quem está dentro: espera o primeiro retrato.
    let voltou = false;
    if (mensagem.tipo === 'sala') {
      eu = mensagem.visao.voce.id;
      if (anunciar) {
        anunciar = false;
        voltou = esteve;
        esteve = true;
        // Na volta vale a verdade da página: quem parou durante a queda sai do ar agora.
        const transmitir = { tipo: 'transmitir', som: opcoes.comSom?.() ?? false } as const;
        if (voltou) enviar(opcoes.transmitindo?.() ? transmitir : { tipo: 'parar' });
        else if (!mensagem.visao.voce.noAr && opcoes.transmitindo?.()) enviar(transmitir);
      }
    }
    opcoes.aoMensagem(mensagem);
    if (voltou) opcoes.aoVoltar?.();
  }

  function fechou(codigo: number) {
    socket = null;
    clearTimeout(silencio);
    soltarVelho();
    parada = codigo === FECHAMENTO.versaoAntiga || codigo === FECHAMENTO.invalida || codigo === FECHAMENTO.semLugar;
    if (codigo === FECHAMENTO.versaoAntiga) opcoes.aoVersaoAntiga();
    else if (parada) opcoes.aoEstado('parada', codigo);
    else {
      opcoes.aoEstado('caiu');
      const espera = ESPERAS_S[Math.min(tentativas, ESPERAS_S.length - 1)] as number;
      tentativas += 1;
      volta = setTimeout(abrir, espera * 1000);
    }
  }

  // O prazo do silêncio conta do último sinal. O tique confere também, porque a aba escondida prende os timers.
  function ouvir() {
    clearTimeout(silencio);
    ouviu = Date.now();
    silencio = setTimeout(conferir, SILENCIO_MS);
  }

  function conferir() {
    if (socket?.readyState !== ABERTO || Date.now() - ouviu < SILENCIO_MS) return;
    const morto = socket;
    socket = null;
    clearTimeout(silencio);
    morto.close(1000);
    opcoes.aoEstado('caiu');
    abrir();
  }

  function abrir() {
    clearTimeout(volta);
    const novo = opcoes.abrir();
    socket = novo;
    novo.onopen = () => {
      if (socket !== novo) return;
      anunciar = true;
      ouvir();
      const lugar = eu && chave ? { volta: { id: eu, chave } } : {};
      enviar({ tipo: 'entrar', versao: VERSAO, apelido, aparelho: opcoes.aparelho, ...lugar });
    };
    novo.onmessage = ({ data }) => {
      if (socket !== novo) return;
      ouvir();
      receber(data);
    };
    novo.onclose = ({ code }) => {
      if (socket === novo) fechou(code);
    };
  }

  // Guardada no cache de voltar do navegador, a página não pode continuar na sala.
  opcoes.janela.addEventListener('pagehide', () => {
    guardada = true;
    clearTimeout(volta);
    clearTimeout(silencio);
    soltarVelho();
    const atual = socket;
    socket = null;
    atual?.close(1000);
  });
  opcoes.janela.addEventListener('pageshow', (evento) => {
    guardada = false;
    if ((evento as PageTransitionEvent).persisted && !socket) abrir();
  });
  // A internet voltou: tenta na hora. A ligação aberta só é solta depois que a nova responder, porque a
  // sala passa o lugar para a nova sem tirar a pessoa.
  opcoes.janela.addEventListener('online', () => {
    if (parada || guardada) return;
    tentativas = 0;
    clearTimeout(silencio);
    if (socket?.readyState === ABERTO) {
      soltarVelho();
      velho = socket;
    } else socket?.close(1000);
    socket = null;
    abrir();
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
      conferir();
      if (socket?.readyState === ABERTO) socket.send('p');
    },
  };
}
