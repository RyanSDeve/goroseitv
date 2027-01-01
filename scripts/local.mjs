// Sobe o site inteiro nesta máquina: o Worker da sala e, na frente dele, o Pages.
// Uso direto: node scripts/local.mjs (porta 8787, pasta dist/site). As provas importam subir() e parar().
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const wrangler = join(raiz, 'node_modules/wrangler/bin/wrangler.js');
const direto = import.meta.main === true;
// Os `name` de wrangler.jsonc e wrangler.sala.jsonc, que é como aparecem no registro do wrangler.
const workers = ['goroseitv', 'goroseitv-sala'];
const filhos = new Set();
let portas = [];

// Devolve a porta que ficou ocupada por um instante, ou null se já havia alguém nela.
function ocupar(porta) {
  return new Promise((pronto) => {
    const servidor = createServer();
    servidor.once('error', () => pronto(null));
    servidor.listen(porta, '127.0.0.1', () => {
      const { port } = servidor.address();
      servidor.close(() => pronto(port));
    });
  });
}

const livre = async (porta) => (await ocupar(porta)) !== null;
const pausa = (ms) => new Promise((pronto) => setTimeout(pronto, ms));

/** Porta livre para o site, com a seguinte também livre para a sala. */
export async function portaLivre() {
  for (;;) {
    const porta = await ocupar(0);
    if (porta < 65535 && (await livre(porta + 1))) return porta;
  }
}

export async function subir({ pasta, porta, estado, registro = '.wrangler/registro', variaveis = {} }) {
  const site = resolve(raiz, pasta);
  if (!existsSync(site)) throw new Error(`não achei ${site}: rode npm run build antes`);
  // Sem isto, a espera abaixo poderia falar com um servidor que já estava no ar.
  for (const p of [porta, porta + 1]) if (!(await livre(p))) throw new Error(`a porta ${p} já está em uso`);
  portas = [porta, porta + 1];

  // Quem foi encerrado à força deixa a entrada no registro, e o wrangler a respeita por 90 s:
  // o processo novo não se registraria e o Pages falaria com o antigo.
  const pastaRegistro = resolve(raiz, registro);
  for (const nome of workers) rmSync(join(pastaRegistro, nome), { force: true });

  const env = {
    ...process.env,
    WRANGLER_HIDE_BANNER: 'true',
    WRANGLER_SEND_METRICS: 'false',
    CLOUDFLARE_CF_FETCH_ENABLED: 'false',
    WRANGLER_REGISTRY_PATH: pastaRegistro,
  };
  let saida = '';
  const iniciar = async (argumentos, persistir) => {
    const comuns = ['--ip', '127.0.0.1', '--persist-to', resolve(raiz, persistir)];
    const inspetor = ['--inspector-port', String(await ocupar(0))];
    const filho = spawn(process.execPath, [wrangler, ...argumentos, ...comuns, ...inspetor], {
      cwd: raiz,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });
    for (const fluxo of [filho.stdout, filho.stderr]) {
      fluxo.on('data', (parte) => {
        saida = `${saida}${parte}`.slice(-4000);
        if (direto) process.stdout.write(parte);
      });
    }
    filhos.add(filho);
  };
  const vars = Object.entries(variaveis).flatMap(([nome, valor]) => ['--var', `${nome}:${valor}`]);
  await iniciar(['dev', '-c', 'wrangler.sala.jsonc', '--port', String(porta + 1), ...vars], estado);
  // Cada processo na sua pasta: na mesma, os dois brigavam pelo banco (SQLITE_BUSY).
  await iniciar(['pages', 'dev', site, '--port', String(porta)], join(estado, 'pages'));

  const endereco = `http://127.0.0.1:${porta}`;
  const limite = Date.now() + 45_000;
  while (Date.now() < limite && [...filhos].every((filho) => filho.exitCode === null)) {
    const resposta = await fetch(`${endereco}/api/saude`, { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (resposta?.ok) return endereco;
    await pausa(250);
  }
  await parar();
  throw new Error(`o servidor local não respondeu em ${endereco}\n${saida}`);
}

// O wrangler abre outros processos (o workerd): é preciso encerrar a árvore inteira.
function matar(filho) {
  if (filho.exitCode !== null || filho.signalCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/T', '/F', '/PID', String(filho.pid)], { stdio: 'ignore' });
  else process.kill(-filho.pid, 'SIGKILL');
}

export async function parar() {
  const saidas = [...filhos].map((filho) => {
    if (filho.exitCode !== null || filho.signalCode !== null) return null;
    const saiu = new Promise((pronto) => filho.once('exit', pronto));
    matar(filho);
    return saiu;
  });
  await Promise.all(saidas);
  filhos.clear();
  for (const porta of portas) {
    for (let vez = 0; vez < 50 && !(await livre(porta)); vez++) await pausa(100);
  }
  portas = [];
}

process.on('exit', () => {
  for (const filho of filhos) matar(filho);
});

if (direto) {
  for (const sinal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sinal, () => parar().then(() => process.exit(0)));
  const endereco = await subir({ pasta: 'dist/site', porta: 8787, estado: '.wrangler/state' });
  console.log(`\ngoroseitv em ${endereco} (Ctrl+C para parar)`);
}
