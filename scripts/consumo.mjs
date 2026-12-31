// Soma o consumo de tokens do projeto pelo histórico local do Claude Code e grava docs/consumo.md.
// Uso: node scripts/consumo.mjs "rótulo da medição"
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';

const raiz = join(import.meta.dirname, '..');
const slug = raiz.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase();
const projetos = join(homedir(), '.claude/projects');
const pasta = readdirSync(projetos).find((p) => p.toLowerCase() === slug);
if (!pasta) throw new Error('histórico do projeto não encontrado');

const CAMPOS = ['output_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens'];
const vazio = () => ({ respostas: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 });
const somar = (a, u) => {
  a.respostas++;
  for (const c of CAMPOS) a[c] += u[c] ?? 0;
};

const respostas = new Map();
for (const nome of readdirSync(join(projetos, pasta), { recursive: true })) {
  if (!nome.endsWith('.jsonl')) continue;
  const arquivo = join(projetos, pasta, nome);
  let agente = null;
  if (nome.includes('subagents')) {
    const meta = arquivo.replace(/\.jsonl$/, '.meta.json');
    agente = existsSync(meta) ? (JSON.parse(readFileSync(meta, 'utf8')).description ?? basename(nome)) : basename(nome);
  }
  for (const linha of readFileSync(arquivo, 'utf8').split('\n')) {
    let m;
    try {
      m = JSON.parse(linha).message;
    } catch {
      continue;
    }
    if (m?.usage && m.id) respostas.set(m.id, { agente, modelo: m.model, u: m.usage });
  }
}

const grupos = new Map();
const agentes = new Map();
const total = vazio();
for (const { agente, modelo, u } of respostas.values()) {
  const chave = `${agente ? 'subagentes' : 'conversa principal'} | ${modelo}`;
  if (!grupos.has(chave)) grupos.set(chave, vazio());
  somar(grupos.get(chave), u);
  somar(total, u);
  if (!agente) continue;
  if (!agentes.has(agente)) agentes.set(agente, vazio());
  somar(agentes.get(agente), u);
}

const n = (x) => x.toLocaleString('pt-BR');
const linha = (nome, c) => `| ${nome} | ${n(c.respostas)} | ${CAMPOS.map((k) => n(c[k])).join(' | ')} |`;
const cabecalho = (primeira) =>
  `| ${primeira} | Respostas | Saída | Gravação em cache | Leitura de cache |\n| --- | --- | --- | --- | --- |`;
const maiores = [...agentes].sort((a, b) => b[1].cache_read_input_tokens - a[1].cache_read_input_tokens).slice(0, 8);

const bloco = [
  `## ${new Date().toLocaleDateString('pt-BR')}: ${process.argv[2] ?? 'medição'}`,
  '',
  'Acumulado desde o início do projeto.',
  '',
  cabecalho('Onde | Modelo'.replace(' | Modelo', ', modelo')),
  ...[...grupos].sort().map(([k, c]) => linha(k.replace(' | ', ', '), c)),
  linha('**Total**', total),
  '',
  'Subagentes que mais leram:',
  '',
  cabecalho('Agente'),
  ...maiores.map(([k, c]) => linha(k, c)),
  '',
].join('\n');

const destino = join(raiz, 'docs/consumo.md');
const antes = existsSync(destino) ? readFileSync(destino, 'utf8') : '# Consumo de tokens\n';
writeFileSync(destino, `${antes}\n${bloco}`);
console.log(bloco);
