import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ler = (...p) => {
  try {
    return readFileSync(join(raiz, ...p), 'utf8');
  } catch {
    return '';
  }
};
const parar = (aviso) => {
  if (aviso) console.log(JSON.stringify({ systemMessage: aviso }));
  process.exit(0);
};
const seguir = (motivo) => {
  console.log(JSON.stringify({ decision: 'block', reason: motivo }));
  process.exit(0);
};

let entrada = {};
try {
  entrada = JSON.parse(readFileSync(0, 'utf8'));
} catch {}
// O loop só segura a conversa em que o dono escreveu `continue`. As outras param à vontade.
const dono = join(raiz, '.claude', 'loop-dono.json');
if (entrada.hook_event_name === 'UserPromptSubmit') {
  if (/^\s*(\/projeto-do-zero\s+)?continue\b/i.test(entrada.prompt ?? '')) {
    writeFileSync(dono, JSON.stringify({ sessao: entrada.session_id }));
    writeFileSync(join(raiz, '.claude', 'loop.json'), '{}'); // o freio recomeça
  }
  process.exit(0); // sem saída: o que este evento imprime entra na conversa
}
if (ler('.claude', 'loop-dono.json') !== JSON.stringify({ sessao: entrada.session_id })) parar();
if (entrada.background_tasks?.length) parar();

const estado = ler('docs', 'ESTADO.md');
const status = estado.match(/^\uFEFF?STATUS:\s*(\w+)/)?.[1];
if (!estado || status === 'ESPERANDO_DONO' || status === 'PAUSA') parar();

let motivo =
  'Leia o próximo passo em docs/ESTADO.md e continue seguindo o CLAUDE.md. Se precisa do dono, use ESPERANDO_DONO e pergunte.';
if (!status)
  motivo =
    'A primeira linha de docs/ESTADO.md precisa ser o STATUS (ver CLAUDE.md). Corrija e continue.';
if (status === 'CONCLUIDO') {
  const fases = [...ler('docs', 'PROJETO.md').matchAll(/^### Fase (\d+)/gm)].map((m) => `fase-${m[1]}.md`);
  let arquivos = [];
  try {
    arquivos = readdirSync(join(raiz, 'docs', 'fases'));
  } catch {}
  const faltam = fases.filter((f) => !arquivos.includes(f));
  const abertas = arquivos.filter((f) => /^\s*- \[ \]/m.test(ler('docs', 'fases', f)));
  if (fases.length && !faltam.length && !abertas.length) parar('Todas as fases concluídas.');
  motivo = `Ainda não está concluído. Pendências: ${[...faltam, ...abertas].join(', ') || 'fases não encontradas no PROJETO.md'}. Volte o STATUS para TRABALHANDO e continue.`;
}

// Freio: depois de 6 tentativas de parar sem o ESTADO.md mudar, devolve para o dono.
let memoria = {};
try {
  memoria = JSON.parse(ler('.claude', 'loop.json'));
} catch {}
const vezes = memoria.estado === estado ? memoria.vezes + 1 : 1;
writeFileSync(
  join(raiz, '.claude', 'loop.json'),
  JSON.stringify({ estado, vezes: vezes > 6 ? 0 : vezes }),
);
if (vezes > 6)
  parar(
    'Loop pausado: 6 tentativas sem avanço no ESTADO.md. Escreva "continue" ou veja o que travou.',
  );
seguir(motivo);
