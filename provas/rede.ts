// Uma rede que cai e aperta, de propósito, sem administrador e sem mexer na rede do PC. Cada pessoa da prova
// tem a sua: um intermediário TCP na frente do site e um UDP no meio do vídeo, trocando a porta nos candidatos.
// A emulação de rede do Chrome (Network.emulateNetworkConditions) foi testada e não alcança o WebRTC.
// O Chrome precisa de --disable-features=WebRtcHideLocalIpsWithMdns, para os candidatos trazerem o endereço.
import { createSocket, type Socket as Udp } from 'node:dgram';
import { once } from 'node:events';
import { connect, createServer, type Socket } from 'node:net';
import type { Page } from 'playwright-core';

export type Rede = Awaited<ReturnType<typeof criarRede>>;

interface Lado {
  cortado: boolean;
  cabe(bytes: number): boolean; // o limite do que este lado manda
  passados: number;
}

// De quem é cada endereço de verdade, e o intermediário que fica na frente dele.
const donos = new Map<string, Lado>();
const meios = new Map<string, Promise<Udp>>();
const abertas = new Set<() => Promise<void>>();

function ler(candidato: string) {
  const partes = candidato.split(' ');
  const [, , transporte = '', , ip = '', porta = '', , tipo] = partes;
  // Só o que dá para desviar: UDP, IPv4, da própria máquina. O resto não é entregue, para nada passar por fora.
  const serve = transporte.toLowerCase() === 'udp' && tipo === 'host' && /^\d+(\.\d+){3}$/.test(ip);
  return serve ? { partes, ip, porta: Number(porta) } : null;
}

// Quem chega por aqui quer falar com `ip:porta`; a resposta dele volta para o último que chegou.
async function abrirMeio(ip: string, porta: number): Promise<Udp> {
  const socket = createSocket('udp4');
  let par: { address: string; port: number } | null = null;
  socket.on('error', () => {});
  socket.on('message', (pacote, de) => {
    const daPonta = de.address === ip && de.port === porta;
    if (!daPonta) par = { address: de.address, port: de.port };
    const para = daPonta ? par : { address: ip, port: porta };
    if (!para) return;
    const quem = donos.get(`${de.address}:${de.port}`);
    const alvo = donos.get(`${para.address}:${para.port}`);
    if (quem?.cortado || alvo?.cortado || (quem && !quem.cabe(pacote.length))) return;
    for (const lado of [quem, alvo]) if (lado) lado.passados++;
    socket.send(pacote, para.port, para.address);
  });
  socket.bind(0, ip);
  await once(socket, 'listening');
  return socket;
}

export async function criarRede(destino: number) {
  let limite = 0; // bytes por segundo
  let fichas = 0;
  let antes = Date.now();
  const lado: Lado = {
    cortado: false,
    passados: 0,
    cabe(bytes) {
      if (!limite) return true;
      const agora = Date.now();
      fichas = Math.min(Math.max(limite / 4, 3000), fichas + ((agora - antes) / 1000) * limite);
      antes = agora;
      if (fichas < bytes) return false;
      fichas -= bytes;
      return true;
    },
  };

  // Cortar não fecha nada: como no Wi-Fi que caiu, o que estava aberto fica mudo para sempre.
  const ligacoes = new Set<{ morta: boolean; pontas: Socket[] }>();
  const servidor = createServer((cliente) => {
    cliente.on('error', () => {});
    if (lado.cortado) return void cliente.destroy();
    const alvo = connect(destino, '127.0.0.1');
    alvo.on('error', () => {});
    const ligacao = { morta: false, pontas: [cliente, alvo] };
    ligacoes.add(ligacao);
    for (const [de, para] of [
      [cliente, alvo],
      [alvo, cliente],
    ] as const) {
      de.on('data', (parte) => ligacao.morta || para.write(parte));
      de.on('close', () => ligacao.morta || para.destroy());
    }
  });
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');
  const { port } = servidor.address() as { port: number };

  const fechar = async () => {
    for (const { pontas } of ligacoes) for (const ponta of pontas) ponta.destroy();
    await new Promise((pronto) => servidor.close(pronto));
  };
  abertas.add(fechar);

  const meu = (candidato: string) => {
    const c = ler(candidato);
    if (c) donos.set(`${c.ip}:${c.porta}`, lado);
  };

  // O candidato de outro, com a porta do intermediário. Nulo: não entregar.
  async function trocar(candidato: string): Promise<string | null> {
    if (!candidato) return candidato;
    const c = ler(candidato);
    if (!c) return null;
    const chave = `${c.ip}:${c.porta}`;
    const meio = meios.get(chave) ?? abrirMeio(c.ip, c.porta);
    meios.set(chave, meio);
    c.partes[5] = String((await meio).address().port);
    return c.partes.join(' ');
  }

  return {
    endereco: `http://127.0.0.1:${port}`,
    meu,
    trocar,
    passados: () => lado.passados,
    cortar() {
      lado.cortado = true;
      for (const ligacao of ligacoes) ligacao.morta = true;
    },
    religar() {
      lado.cortado = false;
    },
    // Aperta o vídeo que este lado manda; 0 solta.
    limitar(kbps: number) {
      limite = kbps * 125;
      fichas = 0;
      antes = Date.now();
    },
    // Antes do `goto`: a página conta os próprios candidatos e recebe os dos outros já trocados.
    async vestir(page: Page) {
      await page.exposeFunction('__redeMeu', meu);
      await page.exposeFunction('__redeTrocar', trocar);
      await page.addInitScript(() => {
        const rede = window as never as { __redeMeu(c: string): void; __redeTrocar(c: string): Promise<string | null> };
        const Original = window.RTCPeerConnection;
        window.RTCPeerConnection = class extends Original {
          constructor(configuracao?: RTCConfiguration) {
            super(configuracao);
            this.addEventListener('icecandidate', (e) => {
              if (e.candidate) rede.__redeMeu(e.candidate.candidate);
            });
          }
          override async addIceCandidate(candidato?: RTCIceCandidateInit | null): Promise<void> {
            const texto = await rede.__redeTrocar(candidato?.candidate ?? '');
            if (texto !== null) await super.addIceCandidate({ ...candidato, candidate: texto });
          }
          override async setRemoteDescription(descricao: RTCSessionDescriptionInit): Promise<void> {
            const linhas = await Promise.all(
              (descricao.sdp ?? '').split('\r\n').map(async (linha) => {
                if (!linha.startsWith('a=candidate:')) return linha;
                const texto = await rede.__redeTrocar(linha.slice(2));
                return texto === null ? null : `a=${texto}`;
              }),
            );
            await super.setRemoteDescription({ type: descricao.type, sdp: linhas.filter((l) => l !== null).join('\r\n') });
          }
        };
      });
    },
  };
}

export async function fecharRedes(): Promise<void> {
  await Promise.all([...abertas].map((fechar) => fechar()));
  abertas.clear();
  for (const meio of meios.values()) (await meio).close();
  meios.clear();
  donos.clear();
}
