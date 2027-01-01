// biome-ignore-all lint/suspicious/noExplicitAny: o JSON da sala é conferido pelas asserções das provas
// Cliente de teste: o WebSocket do Node falando com a sala, como o navegador falaria.
import { request } from 'node:http';

const PRAZO = 5000;

// Os campos vêm do JSON da sala; quem confere o formato é a própria prova.
export type Recebida = Record<string, any> & { tipo: string };

export type Cliente = Awaited<ReturnType<typeof ligar>>;

const abertos = new Set<WebSocket>();

export async function ligar(endereco: string) {
  // `headers` é extensão do Node: o navegador preenche o Origin sozinho.
  const socket = new WebSocket(`${endereco.replace('http', 'ws')}/api/ws`, { headers: { Origin: endereco } } as never);
  const mensagens: Recebida[] = [];
  const avisos = new Set<() => void>();
  const fechamento = new Promise<number>((pronto) =>
    socket.addEventListener('close', (e) => {
      abertos.delete(socket);
      pronto(e.code);
    }),
  );
  socket.addEventListener('message', (e) => {
    const texto = String(e.data);
    mensagens.push(texto.startsWith('{') ? JSON.parse(texto) : { tipo: texto });
    for (const avisar of avisos) avisar();
  });
  await new Promise((pronto, falhou) => {
    socket.addEventListener('open', pronto);
    socket.addEventListener('error', () => falhou(new Error('a ligação não abriu')));
  });
  abertos.add(socket);

  // A primeira mensagem, já recebida ou por vir, que passa no filtro.
  function ate(filtro: (m: Recebida) => boolean, desde = 0, prazo = PRAZO): Promise<Recebida> {
    return new Promise((pronto, falhou) => {
      const olhar = () => {
        const achada = mensagens.slice(desde).find(filtro);
        if (!achada) return;
        clearTimeout(limite);
        avisos.delete(olhar);
        pronto(achada);
      };
      const limite = setTimeout(() => {
        avisos.delete(olhar);
        falhou(new Error(`não chegou em ${prazo} ms; recebidas: ${JSON.stringify(mensagens.slice(-5))}`));
      }, prazo);
      avisos.add(olhar);
      olhar();
    });
  }

  return {
    mensagens,
    fechamento,
    ate,
    texto: (bruto: string | Uint8Array) => socket.send(bruto),
    enviar: (mensagem: object) => socket.send(JSON.stringify(mensagem)),
    // O sinal de vida do navegador. Devolve quem faz parar, como uma aba que travou.
    pingar(intervalo = 500) {
      const relogio = setInterval(() => socket.readyState === WebSocket.OPEN && socket.send('p'), intervalo);
      const parar = () => clearInterval(relogio);
      socket.addEventListener('close', parar);
      return parar;
    },
    fechar: () => {
      socket.close(1000);
      return fechamento;
    },
    // O retrato mais novo que esta pessoa recebeu, assim que ele passar no filtro.
    async visao(filtro: (v: Record<string, any>) => boolean = () => true, prazo = PRAZO) {
      const ultima = () => mensagens.findLast((m) => m.tipo === 'sala');
      await ate(
        () => {
          const m = ultima();
          return m !== undefined && filtro(m.visao);
        },
        0,
        prazo,
      );
      return ultima()?.visao as Record<string, any>;
    },
  };
}

export async function entrar(endereco: string, apelido: string, aparelho = 'pc') {
  const cliente = await ligar(endereco);
  cliente.enviar({ tipo: 'entrar', versao: 1, apelido, aparelho });
  const resposta = await cliente.ate((m) => m.tipo === 'sala' || m.tipo === 'cheia');
  const id: string = resposta.visao?.voce.id ?? '';
  return Object.assign(cliente, { id });
}

export async function fecharTodos() {
  const saidas = [...abertos].map(
    (socket) =>
      new Promise((pronto) => {
        socket.addEventListener('close', pronto);
        socket.close(1000);
      }),
  );
  await Promise.all(saidas);
  abertos.clear();
}

// Pede a ligação por HTTP puro, para ler o status de uma recusa.
export function statusDaLigacao(endereco: string): Promise<number | undefined> {
  return new Promise((pronto, falhou) => {
    const pedido = request(`${endereco}/api/ws`, {
      headers: {
        Connection: 'Upgrade',
        Upgrade: 'websocket',
        'Sec-WebSocket-Version': '13',
        'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
        Origin: endereco,
      },
    });
    pedido.on('response', (resposta) => {
      resposta.resume();
      pronto(resposta.statusCode);
    });
    pedido.on('upgrade', (resposta, ligacao) => {
      ligacao.destroy();
      pronto(resposta.statusCode);
    });
    pedido.on('error', falhou);
    pedido.end();
  });
}
