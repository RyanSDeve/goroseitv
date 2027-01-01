// O ajudante (ÁREA CRÍTICA, RN-06). Só a compilação PROVA é executada, com porta, pasta e registro temporários.
// A do site e a LOCAL são compiladas e lidas, nunca abertas: abrir instalaria de verdade.
// Com o LoL aberto (cliente ou partida), nada compilado aqui roda.
import { type ChildProcess, execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { connect, type Socket } from 'node:net';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CSC, compilar, NOME } from '../scripts/ajudante.mjs';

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

// Nível de um tom no trecho (janela de Hann e Goertzel), em dB. Os tons de prova ficam acima do que se ouve.
function db(amostras: number[], hz: number): number {
  const n = amostras.length;
  if (n === 0) return -140;
  const c = 2 * Math.cos((2 * Math.PI * hz) / 48000);
  let a = 0;
  let b = 0;
  for (let i = 0; i < n; i++) {
    const t = (amostras[i] as number) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n)) + c * a - b;
    b = a;
    a = t;
  }
  return 10 * Math.log10(((a * a + b * b - c * a * b) * 16) / (n * n) + 1e-14);
}

// Só os números ficam em memória, e só até o fim da prova. Devolve o canal esquerdo.
async function ouvir(ligacao: Ligacao, ms = 1500): Promise<number[]> {
  ligacao.pcm.length = 0;
  await pausa(ms);
  const junto = Buffer.concat(ligacao.pcm);
  return Array.from({ length: junto.length / 4 }, (_, i) => junto.readInt16LE(i * 4) / 32768);
}

const JOGO = 20_500;
const VOZ = 21_000;
const OUTRO = 21_500;
const ouve = (x: number[], hz: number) => expect(db(x, hz), `${hz} Hz`).toBeGreaterThan(-60);
const naoOuve = (x: number[], hz: number) => expect(db(x, hz), `${hz} Hz`).toBeLessThan(-80);

describe.skipIf(PARADO)('o som', () => {
  const dir = join(raiz, 'tons');
  const programa = (nome: string) => join(dir, `prova-${nome}.exe`);
  const tons = new Set<ChildProcess>();
  let porta: number;
  let ajudante: ChildProcess;
  let ligacao: Ligacao;

  beforeAll(async () => {
    mkdirSync(dir, { recursive: true });
    const fonte = join(import.meta.dirname, 'ajudante-tom.cs');
    execFileSync(CSC, ['/nologo', '/platform:x64', `/out:${programa('jogo')}`, fonte], { stdio: 'inherit' });
    for (const nome of ['voz', 'outro']) copyFileSync(programa('jogo'), programa(nome));
    porta = await portaLivre();
    ajudante = await abrirAjudante(porta);
  });
  beforeEach(async () => {
    ligacao = await ligar(porta);
  });
  afterEach(async () => {
    ligacao.socket.destroy();
    await Promise.all([...tons].map(calar));
  });
  afterAll(encerrar);

  async function calar(filho: ChildProcess) {
    tons.delete(filho);
    const fim = saiu(filho);
    filho.kill();
    await fim;
    await pausa(200);
  }

  async function tocar(nome: string, hz: number, extra: string[] = []) {
    const filho = rodar(programa(nome), [String(hz), '30', ...extra]);
    tons.add(filho);
    const [, numero] = await linha(filho, /janela (\d+)/);
    await pausa(700); // o tom sobe devagar
    return { filho, janela: Number(numero) };
  }

  const estados = () => ligacao.textos.filter((t) => t.includes('"som"'));
  const ultimo = (estado: string) => expect.poll(() => estados().at(-1), { timeout: 6000 }).toBe(som(estado));
  async function pedir(comando: string, estado = 'ligado') {
    mandar(ligacao, comando);
    await ultimo(estado);
    await pausa(500);
  }

  it('sem comando, nada sai', async () => {
    await tocar('jogo', JOGO);
    expect(await ouvir(ligacao, 800)).toEqual([]);
  });

  it('da janela, só o programa dela', async () => {
    const jogo = await tocar('jogo', JOGO);
    await tocar('outro', OUTRO);
    await pedir(`som janela ${jogo.janela}`);
    const x = await ouvir(ligacao);
    ouve(x, JOGO);
    naoOuve(x, OUTRO);
    expect(x.length / 1.5).toBeGreaterThan(40_000); // 48 mil por segundo
    expect(x.length / 1.5).toBeLessThan(56_000);
  });

  it('janela que não existe, do Discord ou que o contém é recusada', async () => {
    const voz = await tocar('voz', VOZ);
    const pai = await tocar('jogo', JOGO, [programa('voz'), String(VOZ)]);
    for (const janela of [1, voz.janela, pai.janela]) {
      ligacao.textos.length = 0;
      await pedir(`som janela ${janela}`, 'recusado');
      expect(await ouvir(ligacao, 800), String(janela)).toEqual([]);
    }
  });

  it('da tela, tudo menos o Discord', async () => {
    await tocar('jogo', JOGO);
    await tocar('voz', VOZ);
    await tocar('outro', OUTRO);
    await pedir('som tela');
    const x = await ouvir(ligacao);
    ouve(x, JOGO);
    ouve(x, OUTRO);
    naoOuve(x, VOZ);
  });

  it('o Discord que abre depois também fica de fora', async () => {
    await tocar('jogo', JOGO);
    await pedir('som tela');
    await tocar('voz', VOZ);
    await pausa(3000); // confere a cada 2 s
    const x = await ouvir(ligacao);
    ouve(x, JOGO);
    naoOuve(x, VOZ);
  });

  it('dois Discords: recusa até sobrar um', async () => {
    await tocar('jogo', JOGO);
    const um = await tocar('voz', VOZ);
    await tocar('voz', VOZ);
    await pedir('som tela', 'recusado');
    expect(await ouvir(ligacao, 800)).toEqual([]);
    await calar(um.filho);
    await ultimo('ligado');
    await pausa(500);
    const x = await ouvir(ligacao);
    ouve(x, JOGO);
    naoOuve(x, VOZ);
  });

  it('avisa quando a janela é minimizada e quando volta', async () => {
    const jogo = await tocar('jogo', JOGO);
    const janelas = () => ligacao.textos.filter((t) => t.includes('"janela"'));
    const aviso = (minimizada: boolean) => `{"tipo":"janela","minimizada":${minimizada}}`;
    await pedir(`som janela ${jogo.janela}`);
    await expect.poll(janelas).toEqual([aviso(false)]);
    jogo.filho.stdin?.write('minimizar\n');
    await expect.poll(janelas).toEqual([aviso(false), aviso(true)]);
    jogo.filho.stdin?.write('voltar\n');
    await expect.poll(janelas).toEqual([aviso(false), aviso(true), aviso(false)]);
  });

  it('parar corta o som', async () => {
    await tocar('jogo', JOGO);
    await pedir('som tela');
    await pedir('parar', 'parado');
    expect(await ouvir(ligacao, 800)).toEqual([]);
  });

  it('mandando som, usa menos de 2% de um núcleo', async () => {
    await tocar('jogo', JOGO);
    await pedir('som tela');
    const gasto = () =>
      Number(
        execFileSync('powershell', [
          ...['-NoProfile', '-Command'],
          `[int](Get-Process -Id ${ajudante.pid}).TotalProcessorTime.TotalMilliseconds`,
        ]),
      );
    const antes = gasto();
    const inicio = Date.now();
    await pausa(10_000);
    expect((gasto() - antes) / (Date.now() - inicio)).toBeLessThan(0.02);
  });
});

// Instalar de verdade, mas em pasta temporária e numa chave de registro só da prova.
describe.skipIf(PARADO)('instalar, atualizar e remover', () => {
  const base = `${chave}\\instalar`;
  const destino = join(raiz, 'instalado');
  const instalado = join(destino, NOME);
  const pronto = `${destino}.pronto`; // o programa de prova diz aqui o número dele
  const real = 'Software\\Microsoft\\Windows\\CurrentVersion\\Run';
  const pids = new Set<number>();
  let porta: number;
  let antes: string | null;

  const registro = (caminho: string, nome: string): string | null => {
    try {
      return execFileSync('reg', ['query', `HKCU\\${caminho}`, '/v', nome], { encoding: 'utf8', stdio: 'pipe' });
    } catch {
      return null;
    }
  };
  const vivo = (pid: number) => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  const aberto = async (anterior = 0) => {
    const ler = () => (existsSync(pronto) ? Number(readFileSync(pronto, 'utf8')) : 0);
    await expect.poll(() => ler() !== 0 && ler() !== anterior, { timeout: 10_000 }).toBe(true);
    pids.add(ler());
    return ler();
  };
  const baixar = (nome: string, marca: string) => {
    const saida = join(raiz, nome, NOME);
    compilar({ modo: 'prova', saida });
    appendFileSync(saida, marca); // sobra depois do programa: muda o arquivo sem mudar o que ele faz
    return saida;
  };
  const abrir = (arquivo: string, ...mais: string[]) =>
    saiu(rodar(arquivo, [...argumentos(porta, destino).slice(0, -1), base, ...mais]));
  const entra = async () => {
    const ligacao = await ligar(porta);
    expect(ligacao.status).toBe(101);
    ligacao.socket.destroy();
  };

  beforeAll(async () => {
    porta = await portaLivre();
    antes = registro(real, 'goroseitv');
  });
  // Só encerra o que esta prova abriu.
  afterAll(() => {
    for (const pid of pids) if (vivo(pid)) process.kill(pid);
  });

  let primeiro = 0;

  it('abrir o arquivo baixado instala e abre a cópia', async () => {
    const arquivo = baixar('baixado', 'um');
    expect(await abrir(arquivo)).toBe(0);
    primeiro = await aberto();
    expect(readFileSync(instalado).equals(readFileSync(arquivo))).toBe(true);
    expect(registro(`${base}\\Run`, 'goroseitv')).toContain(instalado);
    expect(registro(`${base}\\Uninstall`, 'DisplayName')).toContain('goroseitv');
    expect(registro(`${base}\\Uninstall`, 'UninstallString')).toContain('--remover');
    await entra();
  });

  it('abrir outra vez o instalado não duplica', async () => {
    expect(await abrir(instalado)).toBe(0);
    expect(vivo(primeiro)).toBe(true);
    await entra();
  });

  it('a versão nova pede à antiga que saia, troca e abre', async () => {
    const arquivo = baixar('novo', 'dois');
    expect(await abrir(arquivo)).toBe(0);
    await aberto(primeiro);
    expect(vivo(primeiro)).toBe(false);
    expect(readFileSync(instalado).equals(readFileSync(arquivo))).toBe(true);
    await entra();
  });

  it('remover não deixa resto, e o registro de verdade não é tocado', async () => {
    expect(await abrir(instalado, '--remover')).toBe(0);
    await expect.poll(() => existsSync(destino), { timeout: 15_000 }).toBe(false);
    for (const pid of pids) expect(vivo(pid)).toBe(false);
    expect(registro(`${base}\\Run`, 'goroseitv')).toBeNull();
    expect(registro(`${base}\\Uninstall`, 'DisplayName')).toBeNull();
    expect(registro(real, 'goroseitv')).toBe(antes);
  });
});
