// Roda um comando do projeto, guarda a saída inteira em logs/ e mostra só erro e resumo.
// Uso: node scripts/resumo.mjs <nome> <comando> [argumentos]
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const [nome, ...comando] = process.argv.slice(2);
if (!nome || !comando.length) throw new Error('uso: node scripts/resumo.mjs <nome> <comando> [argumentos]');

const inicio = Date.now();
// Linha única no shell: os comandos vêm do package.json, sem entrada de fora.
const { status, stdout, stderr, error } = spawnSync(comando.join(' '), {
  shell: true,
  encoding: 'utf8',
  maxBuffer: 256 * 1024 * 1024,
});
const saida = `${stdout ?? ''}${stderr ?? ''}${error ? `\n${error.message}` : ''}`;
mkdirSync('logs', { recursive: true });
writeFileSync(`logs/${nome}.log`, saida);

const linhas = saida.split(/\r?\n/).filter((linha) => linha.trim());
if (status !== 0) {
  const erros = linhas.filter((linha) => /error|erro|⨯|failed|fail/i.test(linha));
  console.error([...new Set([...erros.slice(0, 20), ...linhas.slice(-15)])].join('\n'));
}
const segundos = ((Date.now() - inicio) / 1000).toFixed(0);
console.log(`${nome}: ${status === 0 ? 'ok' : `falhou (${status})`} em ${segundos} s, saída em logs/${nome}.log`);
process.exit(status ?? 1);
