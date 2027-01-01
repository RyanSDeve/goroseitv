// Compila o ajudante com o csc.exe que já vem no Windows (.NET Framework 4, C# 5). Nada é baixado nem executado.
// Uso: node scripts/ajudante.mjs         a do site, em dist/site/ajudante (só aceita o site publicado)
//      node scripts/ajudante.mjs local   no mesmo lugar, para npm run dev (só aceita o site desta máquina)
// As provas importam compilar() e pedem a de prova, em pasta temporária.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const fontes = join(raiz, 'ajudante');
export const CSC = 'C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe';
export const NOME = 'goroseitv-ajudante.exe';
const MODOS = { site: [], local: ['/define:LOCAL'], prova: ['/define:PROVA'] };

export function compilar({ modo = 'site', saida = join(raiz, 'dist/site/ajudante', NOME) } = {}) {
  if (!Object.hasOwn(MODOS, modo)) throw new Error(`compilação desconhecida: ${modo}`);
  if (!existsSync(CSC)) throw new Error(`o ajudante só se compila no Windows: não achei ${CSC}`);
  mkdirSync(dirname(resolve(saida)), { recursive: true });
  const arquivos = readdirSync(fontes).filter((nome) => nome.endsWith('.cs'));
  const opcoes = [
    ...['/nologo', '/target:winexe', '/platform:x64', '/optimize+', '/codepage:65001', '/warnaserror+'],
    ...['/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll', '/win32icon:icone.ico'],
    ...MODOS[modo],
    `/out:${resolve(saida)}`,
  ];
  execFileSync(CSC, [...opcoes, ...arquivos], { cwd: fontes, stdio: 'inherit' });
  return resolve(saida);
}

if (import.meta.main === true) compilar({ modo: process.argv[2] ?? 'site' });
