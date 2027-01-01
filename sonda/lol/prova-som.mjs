// Prova 1.3: som de cliente e partida. Compila som.cs numa pasta temporária e roda. Cerca de 45 s, sem janela.
//   node sonda/lol/prova-som.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (execFileSync('tasklist', ['/FI', 'IMAGENAME eq League of Legends.exe']).includes('League of Legends.exe')) {
  throw new Error('há uma partida de LoL em andamento: não começar');
}
const pasta = mkdtempSync(join(tmpdir(), 'som-'));
try {
  const exe = join(pasta, 'prova-som.exe');
  execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', `/out:${exe}`, 'som.cs'], { cwd: import.meta.dirname, stdio: 'inherit' });
  execFileSync(exe, { stdio: 'inherit' });
} finally {
  rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}
