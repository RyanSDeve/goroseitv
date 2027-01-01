// No Windows, rodar de "c:\" (letra minúscula) carrega o Vitest duas vezes e nenhum teste roda.
// Aqui ele parte do caminho como está no disco. Uso: node scripts/vitest.mjs [opções do vitest run]
import { spawnSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';

const raiz = realpathSync.native('.');
const vitest = join(raiz, 'node_modules/vitest/vitest.mjs');
const { status } = spawnSync(process.execPath, [vitest, 'run', ...process.argv.slice(2)], { cwd: raiz, stdio: 'inherit' });
process.exit(status ?? 1);
