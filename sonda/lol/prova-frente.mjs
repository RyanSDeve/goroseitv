// Prova 1.2: quem está na frente.
//   node sonda/lol/prova-frente.mjs --sem-janela   testes, monitores, custo e o que o modo observar grava
//   node sonda/lol/prova-frente.mjs                trocas de janela de verdade: PRECISA DO PC LIVRE
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (execFileSync('tasklist', ['/FI', 'IMAGENAME eq League of Legends.exe']).includes('League of Legends.exe')) {
  throw new Error('há uma partida de LoL em andamento: não começar');
}

const semJanela = process.argv.includes('--sem-janela');
const pasta = mkdtempSync(join(tmpdir(), 'frente-'));
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
const compilar = (fonte, nome, extra = []) => {
  const saida = join(pasta, nome);
  execFileSync('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe', ['/nologo', `/out:${saida}`, ...extra, fonte], { cwd: import.meta.dirname, stdio: 'inherit' });
  return saida;
};
const filhos = [];
// Cada filho acumula as linhas que escreve.
const solta = (cmd, args) => {
  const f = spawn(cmd, args, { windowsHide: true });
  f.linhas = [];
  let resto = '';
  f.stdout.on('data', (d) => {
    const partes = (resto + d).split(/\r?\n/);
    resto = partes.pop();
    f.linhas.push(...partes);
  });
  f.fim = new Promise((ok) => f.on('close', ok));
  filhos.push(f);
  return f;
};
const ate = async (cond, ms = 3000) => {
  for (const limite = Date.now() + ms; Date.now() < limite; await pausa(5)) {
    const v = cond();
    if (v) return v;
  }
  return null;
};
const falhas = [];
const confere = (ok, caso) => {
  console.log(`${ok ? 'ok    ' : 'FALHOU'} ${caso}`);
  if (!ok) falhas.push(caso);
};

try {
  const frente = compilar('frente.cs', 'frente.exe');
  const nomes = ['prova-cliente.exe', 'prova-partida.exe', 'prova-cima.exe'];
  const [exeCliente, exePartida, exeCima] = nomes.map((n) => compilar('janela.cs', n, ['/target:winexe']));
  process.stdout.write(execFileSync(frente, ['teste']));
  const monitores = String(execFileSync(frente, ['monitores'])).trim();
  console.log(monitores);

  if (semJanela) {
    console.log('medindo o custo por 30 s...');
    process.stdout.write(execFileSync(frente, ['medir', '--segundos', '30']));
    const arquivo = join(pasta, 'observar.txt');
    execFileSync(frente, ['observar', arquivo, '--segundos', '5']);
    const linhas = readFileSync(arquivo, 'utf8').trim().split(/\r?\n/);
    console.log(linhas.map((l) => l.slice(13)).join(' | '));
    for (const l of linhas) assert.match(l.slice(13), /^(frente: outra|processos: .*)$/, 'sem cliente da Riot na frente, só pode haver "outra"');
    console.log('PASSOU (sem trocar de janela)');
  } else {
    console.log('Cerca de 1 minuto: janelas coloridas trocando, Alt+Tab, menu Iniciar, Win+Tab e um aviso do Windows. Não use o PC.');
    const [, largura, altura, px, py] = /monitor \d+: (\d+)x(\d+) em (-?\d+),(-?\d+).*principal/.exec(monitores).map(Number);
    const janela = (exe, x, y, w, h, cor, ...extra) => solta(exe, [String(x), String(y), String(w), String(h), cor, ...extra]);
    const cliente = janela(exeCliente, px + 100, py + 80, 1280, 720, 'Teal');
    const partida = janela(exePartida, px, py, largura, altura, 'Olive');
    await ate(() => cliente.linhas.includes('pronta') && partida.linhas.includes('pronta'), 10_000);
    const olho = solta(frente, ['ver', '--cliente', nomes[0], '--partida', nomes[1]]);
    const manda = (f, ordem) => f.stdin.write(`${ordem}\n`);
    const ultima = () => olho.linhas.at(-1)?.replace(/^t=\d+ /, '') ?? '';
    const chega = (re, ms) => ate(() => re.test(ultima()) && olho.linhas.at(-1), ms);

    // 40 trocas: do pedido de foco até a linha da frente.
    const demoras = [];
    for (let i = 0; i < 40; i++) {
      const [alvo, nome] = i % 2 ? [partida, 'partida'] : [cliente, 'cliente'];
      const antes = alvo.linhas.length;
      manda(alvo, 'frente');
      const linha = await chega(new RegExp(`^o=${nome} `), 2000);
      const pediu = await ate(() => alvo.linhas.slice(antes).find((l) => l.endsWith('pediu')));
      if (linha && pediu) demoras.push(Number(/t=(\d+)/.exec(linha)[1]) - Number(/t=(\d+)/.exec(pediu)[1]));
      await pausa(300);
    }
    console.log(`trocas percebidas: ${demoras.length}/40, maior demora ${Math.max(...demoras)} ms`);
    confere(demoras.length === 40 && Math.max(...demoras) <= 50, 'troca percebida em até 50 ms');

    manda(cliente, 'frente');
    await pausa(500);
    confere(ultima().startsWith(`o=cliente x=100 y=80 w=1280 h=720 mw=${largura} mh=${altura} `) && ultima().endsWith('coberta=0'), `retângulo do cliente (${ultima()})`);
    manda(partida, 'frente');
    await pausa(500);
    confere(ultima().startsWith(`o=partida x=0 y=0 w=${largura} h=${altura} `) && ultima().endsWith('coberta=0'), `janela do tamanho da tela, sem nada por cima (${ultima()})`);

    for (const [tecla, nome] of [['alttab', 'Alt+Tab'], ['win', 'menu Iniciar'], ['wintab', 'Win+Tab']]) {
      manda(partida, 'frente');
      await chega(/^o=partida /);
      await pausa(300);
      manda(partida, `tecla ${tecla}`);
      confere(Boolean(await chega(/^o=outra$/, 1500)), `${nome} conta como "outra"`);
      await pausa(800);
      manda(partida, 'tecla solta');
      await pausa(800);
    }

    manda(partida, 'frente');
    await chega(/^o=partida .*coberta=0$/);
    const cima = janela(exeCima, px + 200, py + 200, 300, 120, 'Red', 'cima');
    confere(Boolean(await chega(/^o=partida .*coberta=1$/, 3000)), 'janela sem foco por cima conta como "coberta"');
    manda(cima, 'sair');
    confere(Boolean(await chega(/^o=partida .*coberta=0$/, 3000)), 'descoberta de novo');
    manda(partida, 'aviso');
    confere(Boolean(await chega(/coberta=1$/, 6000)), 'aviso do Windows por cima conta como "coberta" (falha se os avisos estiverem desligados)');
    await pausa(6000);

    manda(cliente, 'sair');
    manda(partida, 'sair');
    olho.kill();
    console.log('medindo o custo por 30 s...');
    process.stdout.write(execFileSync(frente, ['medir', '--segundos', '30']));
    console.log(falhas.length ? `NÃO PASSOU: ${falhas.join('; ')}` : 'PASSOU. Para a outra escala (100% ou 125%), mude nas configurações do Windows e rode de novo.');
    process.exitCode = falhas.length ? 1 : 0;
  }
} finally {
  for (const f of filhos) f.kill();
  await pausa(1000);
  rmSync(pasta, { recursive: true, force: true, maxRetries: 5 });
}
