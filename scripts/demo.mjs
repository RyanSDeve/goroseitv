// Quatro pessoas numa página, na sala local: sem internet e sem conta. Uso: npm run demo (Ctrl+C para parar).
// Com `-- --sem-abrir`, só sobe o servidor.
import { spawn } from 'node:child_process';
import { parar, subir } from './local.mjs';

for (const sinal of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(sinal, () => parar().then(() => process.exit(0)));

const endereco = `${await subir({ pasta: 'dist/demo', porta: 8787, estado: '.wrangler/demo' })}/quatro.html`;
console.log(`\nquatro pessoas em ${endereco} (Ctrl+C para parar)`);

if (!process.argv.includes('--sem-abrir')) {
  const [programa, argumentos] =
    process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', endereco]]
      : [process.platform === 'darwin' ? 'open' : 'xdg-open', [endereco]];
  spawn(programa, argumentos, { stdio: 'ignore' }).on('error', () => {});
}
