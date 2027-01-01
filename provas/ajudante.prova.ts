// O ajudante (ÁREA CRÍTICA, RN-06). Só a compilação PROVA é executada, com porta, pasta e registro temporários.
// A do site e a LOCAL são compiladas e lidas, nunca abertas: abrir instalaria de verdade.
// Com o LoL aberto (cliente ou partida), nada compilado aqui roda.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compilar, NOME } from '../scripts/ajudante.mjs';

const ORIGEM = 'https://goroseitv.pages.dev';
const OLA = '{"tipo":"ola","versao":1}';
const som = (estado: string) => `{"tipo":"som","estado":"${estado}"}`;

const lolAberto = () => /^(League of Legends\.exe|LeagueClient)/im.test(execFileSync('tasklist', { encoding: 'utf8' }));
const PARADO = lolAberto();
if (PARADO) console.warn('ajudante: há LoL aberto (cliente ou partida). Só as provas que não executam nada rodam.');

const raiz = mkdtempSync(join(tmpdir(), 'goroseitv-prova-'));
const chave = `Software\\goroseitv-prova-${randomBytes(4).toString('hex')}`;
const pausa = (ms: number) => new Promise<void>((pronto) => setTimeout(pronto, ms));
const filhos = new Set<ChildProcess>();

// Toda execução de programa compilado passa por aqui.
function rodar(exe: string, args: string[] = []): ChildProcess {
  if (lolAberto()) throw new Error('há LoL aberto: não executar nada');
  const filho = spawn(exe, args, { windowsHide: true });
  filhos.add(filho);
  return filho;
}

const saiu = (filho: ChildProcess) =>
  filho.exitCode !== null || filho.signalCode !== null
    ? Promise.resolve(filho.exitCode)
    : new Promise<number | null>((pronto) => filho.once('exit', (codigo) => pronto(codigo)));

function linha(filho: ChildProcess, esperada: RegExp, ms = 8000): Promise<RegExpExecArray> {
  return new Promise((pronto, erro) => {
    let texto = '';
    const prazo = setTimeout(() => erro(new Error(`o programa não disse ${esperada}: ${texto}`)), ms);
    filho.stdout?.on('data', (parte) => {
      texto += parte;
      const achado = esperada.exec(texto);
      if (!achado) return;
      clearTimeout(prazo);
      pronto(achado);
    });
  });
}

async function portaLivre(): Promise<number> {
  const { createServer } = await import('node:net');
  return new Promise((pronto) => {
    const servidor = createServer().listen(0, '127.0.0.1', () => {
      const { port } = servidor.address() as { port: number };
      servidor.close(() => pronto(port));
    });
  });
}

interface Pedido {
  caminho?: string;
  origem?: string | null;
  host?: string;
  metodo?: string;
  extra?: string;
}

interface Ligacao {
  socket: Socket;
  status: number; // 0: fechou sem responder
  cabecalhos: string;
  textos: string[];
  pcm: Buffer[];
  fechada: Promise<void>;
}

// WebSocket à mão, para escolher a origem, o host e mandar quadros tortos.
function ligar(porta: number, pedido: Pedido = {}): Promise<Ligacao> {
  const { caminho = '/v1', origem = ORIGEM, host = `127.0.0.1:${porta}`, metodo = 'GET', extra = '' } = pedido;
  const socket = connect(porta, '127.0.0.1');
  const textos: string[] = [];
  const pcm: Buffer[] = [];
  let resto = Buffer.alloc(0);
  let cabecalhos = '';
  let fechar: () => void;
  const fechada = new Promise<void>((pronto) => {
    fechar = pronto;
  });
  return new Promise((pronto) => {
    const entregar = (status: number) => pronto({ socket, status, cabecalhos, textos, pcm, fechada });
    socket.on('error', () => {});
    socket.on('close', () => {
      fechar();
      entregar(0);
    });
    socket.on('connect', () => {
      const linhas = [`${metodo} ${caminho} HTTP/1.1`, `Host: ${host}`, 'Upgrade: websocket', 'Connection: Upgrade'];
      linhas.push(`Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}`, 'Sec-WebSocket-Version: 13');
      if (origem !== null) linhas.push(`Origin: ${origem}`);
      socket.write(`${linhas.join('\r\n')}\r\n${extra}\r\n`);
    });
    socket.on('data', (parte) => {
      resto = Buffer.concat([resto, parte]);
      if (!cabecalhos) {
        const fim = resto.indexOf('\r\n\r\n');
        if (fim < 0) return;
        cabecalhos = resto.subarray(0, fim).toString();
        resto = resto.subarray(fim + 4);
        const status = Number(cabecalhos.split(' ')[1]);
        if (status !== 101) return entregar(status);
      }
      for (;;) {
        if (resto.length < 2) return;
        const curto = (resto[1] as number) & 0x7f;
        const inicio = curto === 126 ? 4 : 2;
        if (resto.length < inicio) return;
        const tamanho = curto === 126 ? resto.readUInt16BE(2) : curto;
        if (resto.length < inicio + tamanho) return;
        const dado = resto.subarray(inicio, inicio + tamanho);
        if (resto[0] === 0x81) textos.push(dado.toString());
        if (resto[0] === 0x82) pcm.push(Buffer.from(dado));
        resto = resto.subarray(inicio + tamanho);
        if (textos[0] === OLA) entregar(101);
      }
    });
  });
}

function quadro(dado: string | Buffer, { primeiro = 0x81, mascarado = true } = {}): Buffer {
  const corpo = Buffer.from(dado);
  const tamanho =
    corpo.length < 126 ? Buffer.from([corpo.length]) : Buffer.from([126, corpo.length >> 8, corpo.length & 255]);
  if (mascarado) tamanho[0] = (tamanho[0] as number) | 0x80;
  const mascara = mascarado ? randomBytes(4) : Buffer.alloc(0);
  const mexido = mascarado ? corpo.map((byte, i) => byte ^ (mascara[i % 4] as number)) : corpo;
  return Buffer.concat([Buffer.from([primeiro]), tamanho, mascara, Buffer.from(mexido)]);
}

const mandar = (ligacao: Ligacao, comando: string) => ligacao.socket.write(quadro(comando));

// Cada compilação PROVA roda de dentro da própria pasta, já "instalada": assim não se instala sozinha.
const pasta = join(raiz, 'ajudante');
const exe = join(pasta, NOME);
const argumentos = (porta: number, onde = pasta) => [
  ...['--porta', String(porta), '--origem', ORIGEM],
  ...['--discord', 'prova-voz.exe', '--pasta', onde, '--chave', chave],
];

async function abrirAjudante(porta: number): Promise<ChildProcess> {
  const ajudante = rodar(exe, argumentos(porta));
  await linha(ajudante, /pronto/);
  return ajudante;
}

beforeAll(() => {
  mkdirSync(pasta, { recursive: true });
  compilar({ modo: 'prova', saida: exe });
});

async function encerrar() {
  const saidas = [...filhos].map((filho) => {
    const fim = saiu(filho);
    filho.kill();
    return fim;
  });
  await Promise.all(saidas);
  filhos.clear();
}

afterAll(async () => {
  await encerrar();
  try {
    execFileSync('reg', ['delete', `HKCU\\${chave}`, '/f'], { stdio: 'ignore' });
  } catch {
    // não chegou a existir
  }
  rmSync(raiz, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
});

describe('o que se compila', () => {
  // Os textos ficam no programa em UTF-16.
  const tem = (arquivo: Buffer, texto: string) =>
    arquivo.includes(Buffer.from(texto, 'utf16le')) || arquivo.includes(Buffer.from(texto, 'utf8'));
  const compilado = (modo: 'site' | 'local') => {
    const saida = join(raiz, `${modo}.exe`);
    compilar({ modo, saida });
    return readFileSync(saida);
  };
  const DA_PROVA = ['--porta', '--origem', '--discord', '--pasta', '--chave', 'goroseitv-prova', '.pronto'];

  it('a do site só conhece o site', () => {
    const arquivo = compilado('site');
    expect(tem(arquivo, ORIGEM)).toBe(true);
    for (const texto of ['127.0.0.1:8787', ...DA_PROVA]) expect(tem(arquivo, texto), texto).toBe(false);
  });

  it('a LOCAL só conhece o site desta máquina', () => {
    const arquivo = compilado('local');
    expect(tem(arquivo, 'http://127.0.0.1:8787')).toBe(true);
    for (const texto of ['goroseitv.pages.dev', ...DA_PROVA]) expect(tem(arquivo, texto), texto).toBe(false);
  });
});

describe.skipIf(PARADO)('a porta', () => {
  let porta: number;
  let ajudante: ChildProcess;
  beforeAll(async () => {
    porta = await portaLivre();
    ajudante = await abrirAjudante(porta);
  });
  afterAll(encerrar);

  const vivo = async () => {
    const ligacao = await ligar(porta);
    expect(ligacao.status).toBe(101);
    expect(ligacao.textos).toEqual([OLA]);
    ligacao.socket.destroy();
  };

  it('o site entra e recebe o olá, sem liberação para outros', async () => {
    const ligacao = await ligar(porta);
    expect(ligacao.status).toBe(101);
    expect(ligacao.textos).toEqual([OLA]);
    expect(ligacao.cabecalhos.toLowerCase()).not.toContain('access-control');
    ligacao.socket.destroy();
  });

  it.each([
    ['origem parecida', { origem: `${ORIGEM}.exemplo.com` }],
    ['sem https', { origem: 'http://goroseitv.pages.dev' }],
    ['prévia', { origem: 'https://x.goroseitv.pages.dev' }],
    ['null', { origem: 'null' }],
    ['sem origem', { origem: null }],
    ['duas origens', { extra: 'Origin: https://exemplo.com\r\n' }],
    ['host de um domínio', { host: 'exemplo.com' }],
    ['host localhost', { host: 'localhost:47613' }],
    ['outro caminho', { caminho: '/v2' }],
    ['caminho com resto', { caminho: '/v1?x=1' }],
    ['outro método', { metodo: 'POST' }],
    ['cabeçalho gigante', { extra: `X-Grande: ${'a'.repeat(9000)}\r\n` }],
  ] as [string, Pedido][])('recusa %s', async (_nome, pedido) => {
    const ligacao = await ligar(porta, pedido);
    expect(ligacao.status).not.toBe(101);
    expect(ligacao.textos).toEqual([]);
    ligacao.socket.destroy();
    await vivo();
  });

  it('cabeçalho que não chega em 3 s é desligado', async () => {
    const socket = connect(porta, '127.0.0.1');
    socket.on('error', () => {});
    const inicio = Date.now();
    socket.on('connect', () => socket.write('GET /v1 HTTP/1.1\r\n'));
    await new Promise((pronto) => socket.on('close', pronto));
    expect(Date.now() - inicio).toBeGreaterThan(2500);
    expect(Date.now() - inicio).toBeLessThan(4500);
    await vivo();
  });

  it.each([
    ['gigante', quadro('x'.repeat(65))],
    ['enorme', quadro('x'.repeat(4000))],
    ['binária', quadro('parar', { primeiro: 0x82 })],
    ['em pedaços', quadro('parar', { primeiro: 0x01 })],
    ['pela metade', quadro('parar').subarray(0, 4)],
    ['sem máscara', quadro('parar', { mascarado: false })],
    ['desconhecida', quadro('abrir calc.exe')],
    ['comando com resto', quadro('som tela ')],
    ['janela com zero à frente', quadro('som janela 01')],
    ['janela grande demais', quadro('som janela 4294967296')],
  ])('mensagem %s fecha, sem derrubar o programa', async (_nome, bytes) => {
    const ligacao = await ligar(porta);
    ligacao.socket.write(bytes);
    await ligacao.fechada;
    expect(ajudante.exitCode).toBeNull();
    await vivo();
  });

  it('parar responde e a ligação continua', async () => {
    const ligacao = await ligar(porta);
    mandar(ligacao, 'parar');
    await expect.poll(() => ligacao.textos).toEqual([OLA, som('parado')]);
    ligacao.socket.destroy();
  });

  it('uma ligação por vez: a mais nova vale', async () => {
    const antiga = await ligar(porta);
    const nova = await ligar(porta);
    await antiga.fechada;
    mandar(nova, 'parar');
    await expect.poll(() => nova.textos).toContain(som('parado'));
    // Origem recusada não derruba quem está ligado.
    (await ligar(porta, { origem: 'null' })).socket.destroy();
    mandar(nova, 'parar');
    await expect.poll(() => nova.textos.filter((t) => t === som('parado')).length).toBe(2);
    nova.socket.destroy();
  });

  it('outro endereço da máquina não conecta', async () => {
    const outros = Object.values(networkInterfaces())
      .flatMap((lista) => lista ?? [])
      .filter((i) => i.family === 'IPv4' && !i.internal)
      .map((i) => i.address);
    for (const endereco of [...outros, '::1']) {
      const conectou = await new Promise((pronto) => {
        const socket = connect({ port: porta, host: endereco, timeout: 2000 });
        const fim = (resposta: boolean) => {
          socket.destroy();
          pronto(resposta);
        };
        socket.on('connect', () => fim(true));
        socket.on('error', () => fim(false));
        socket.on('timeout', () => fim(false));
      });
      expect(conectou, endereco).toBe(false);
    }
  });

  it('porta ocupada: o segundo avisa e sai', async () => {
    // Outra pasta e outra chave: sem isso, o segundo sairia por já haver um aberto.
    const outra = join(raiz, 'segundo');
    mkdirSync(outra, { recursive: true });
    const segundo = join(outra, NOME);
    compilar({ modo: 'prova', saida: segundo });
    const filho = rodar(segundo, [...argumentos(porta, outra).slice(0, -1), `${chave}\\segundo`]);
    expect(await saiu(filho)).toBe(2);
    await vivo();
  });
});
