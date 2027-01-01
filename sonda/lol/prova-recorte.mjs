// Prova 1.1: recorte do Modo LoL. Só números e cores; nenhuma imagem é gravada.
//   node sonda/lol/prova-recorte.mjs --sem-janela   fonte inventada (ou --tela), Chrome sem janela, sem medir fps do jogo
//   node sonda/lol/prova-recorte.mjs                medição completa: PRECISA DO PC LIVRE (jogo falso em tela cheia)
//   node sonda/lol/prova-recorte.mjs --ensaio       o código da medição, sem janela e sem carga; os números não valem
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';
import { retanguloPar } from './recorte.worker.js';

const semPartida = () => {
  if (execFileSync('tasklist', ['/FI', 'IMAGENAME eq League of Legends.exe']).includes('League of Legends.exe')) {
    throw new Error('há uma partida de LoL em andamento: não começar');
  }
};

assert.deepEqual(retanguloPar({ x: 1, y: 3, w: 1279, h: 719 }, 1920, 1080), { x: 0, y: 2, width: 1278, height: 718 });
assert.deepEqual(retanguloPar({ x: 320, y: 180, w: 1280, h: 720 }, 1920, 1080), { x: 320, y: 180, width: 1280, height: 720 });
assert.deepEqual(retanguloPar({ x: -10, y: 900, w: 3000, h: 400 }, 1920, 1080), { x: 0, y: 900, width: 1920, height: 180 });
assert.equal(retanguloPar({ x: 1920, y: 0, w: 100, h: 100 }, 1920, 1080), null);
assert.equal(retanguloPar(null, 1920, 1080), null);

const semJanela = process.argv.includes('--sem-janela');
const telaDeVerdade = !semJanela || process.argv.includes('--tela');
const ensaio = process.argv.includes('--ensaio');
const SEGUNDOS = semJanela ? 6 : ensaio ? 2 : 60;
const NOMES_DA_TELA = ['Entire screen', 'Screen 1', 'Tela inteira', 'Tela 1'];
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

const servidor = createServer((pedido, resposta) => {
  const nome = /^\/([a-z.]+\.(?:html|js))(?:\?|$)/.exec(pedido.url)?.[1];
  if (!nome) return resposta.writeHead(404).end();
  resposta.writeHead(200, { 'content-type': nome.endsWith('js') ? 'text/javascript' : 'text/html; charset=utf-8' });
  resposta.end(readFileSync(new URL(nome, import.meta.url)));
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${servidor.address().port}`;
const navegadores = [];

// O Playwright desliga por conta própria o freio de página escondida; o caso real precisa dele.
const FREIOS = ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--enable-automation'];
async function abrir(headless, args, url) {
  const navegador = await chromium.launch({ channel: 'chrome', headless, args, ignoreDefaultArgs: FREIOS });
  navegadores.push(navegador);
  const pagina = await navegador.newPage({ viewport: null });
  await pagina.goto(`${base}/${url}`);
  return pagina;
}

// Abre a página que captura. Com a tela de verdade, tenta os nomes que o Chrome dá a ela.
async function capturar(headless) {
  if (!telaDeVerdade) {
    const pagina = await abrir(headless, [], 'recorte.html');
    return { pagina, fonte: await pagina.evaluate(() => iniciar({ fonte: 'falsa' })) };
  }
  for (const nome of NOMES_DA_TELA) {
    const pagina = await abrir(headless, [`--auto-select-desktop-capture-source=${nome}`, '--lang=en-US'], 'recorte.html');
    const fonte = await Promise.race([pagina.evaluate(() => iniciar({ fonte: 'tela' })), pausa(8000)]).catch(() => null);
    if (fonte?.tipo === 'monitor') return { pagina, fonte };
    await navegadores.pop().close();
  }
  throw new Error('o Chrome não escolheu a tela sozinho');
}

async function trecho(pagina, jogo, caminho, segundos) {
  await pagina.evaluate((c) => usar(c), caminho);
  await pausa(semJanela ? 2000 : 5000);
  const antes = await pagina.evaluate(() => medir());
  await jogo?.evaluate(() => zerar());
  await pausa(segundos * 1000);
  const depois = await pagina.evaluate(() => medir());
  const s = (depois.agora - antes.agora) / 1000;
  const por = (k) => (depois[k] - antes[k]) / s;
  const codificados = depois.codificados - antes.codificados;
  return {
    caminho,
    fpsJogo: jogo ? Math.round((await jogo.evaluate(() => fps())) * 10) / 10 : null,
    fpsCaptura: Math.round(por('capturados') * 10) / 10,
    fpsFonteDoEnvio: Math.round(por('daFonte') * 10) / 10,
    fpsRecebido: Math.round(por('recebidos') * 10) / 10,
    msPorQuadro: codificados ? Math.round(((depois.tempoCodificando - antes.tempoCodificando) / codificados) * 10000) / 10 : null,
    codificador: depois.codificador,
    eficiente: depois.eficiente,
    recebido: `${depois.largura}x${depois.altura}`,
    pagina: depois.pagina,
  };
}

try {
  semPartida();
  if (semJanela) {
    const { pagina, fonte } = await capturar(true);
    console.log('fonte:', JSON.stringify(fonte));
    const linhas = [];
    for (const c of ['A', 'B', 'C', 'B', 'A']) linhas.push(await trecho(pagina, null, c, SEGUNDOS));
    console.table(linhas);

    // Trocar o retângulo no meio, sem nova oferta.
    await pagina.evaluate(() => usar('B'));
    const meio = { x: 320, y: 180, w: 1280, h: 720 };
    const passos = [];
    await pagina.evaluate((vigiaCores) => vigiar(vigiaCores), !telaDeVerdade);
    for (const r of [meio, null, meio, null, meio]) {
      await pagina.evaluate((x) => retangulo(x), r);
      await pausa(3000);
      const m = await pagina.evaluate(() => medir());
      passos.push({ pedido: r ? `${r.w}x${r.h}` : 'tela inteira', recebido: `${m.largura}x${m.altura}` });
    }
    const vigia = await pagina.evaluate(() => vigiado());
    const m = await pagina.evaluate(() => medir());
    console.table(passos);
    console.log('quadros vigiados:', vigia.quadros, '| errados:', vigia.errados, '| ofertas:', m.ofertas);
    for (const p of passos) assert.equal(p.recebido, p.pedido === 'tela inteira' ? fonte.tamanho : p.pedido);
    assert.equal(m.ofertas, 1, 'trocar o retângulo não pode pedir nova oferta');
    assert.equal(vigia.errados, 0, 'quadro com imagem de fora do retângulo');
    // A tela parada quase não manda quadros: só o que muda.
    assert.ok(vigia.quadros > (telaDeVerdade ? 5 : 100));
    console.log('PASSOU (sem medir o jogo)');
  } else {
    console.log('Medição completa: cerca de 15 minutos com o jogo falso em tela cheia. Não use o PC. Alt+F4 ou Ctrl+C encerra.');
    const abrirJogo = () => abrir(ensaio, ['--kiosk', '--disable-gpu-vsync', '--disable-frame-rate-limit'], 'jogo.html');
    const fechar = (pagina) => {
      const navegador = pagina.context().browser();
      navegadores.splice(navegadores.indexOf(navegador), 1);
      return navegador.close();
    };
    const primeiro = await abrirJogo();
    const carga = ensaio ? 5 : await primeiro.evaluate(() => calibrar(60));
    await fechar(primeiro);
    console.log(`carga calibrada: ${carga} (jogo sozinho perto de 60 fps)`);
    const tudo = {};
    for (const [nome, headless, cargaDaRodada, teto, caminhos] of [
      ['descoberta, placa no limite', true, carga, ensaio ? 60 : 0, ['A', 'B', 'C', 'B', 'A']],
      ['coberta pelo jogo, placa no limite', ensaio, carga, ensaio ? 60 : 0, ['A', 'B', 'C', 'B', 'A']],
      ['coberta pelo jogo, placa com folga', ensaio, Math.ceil(carga / 2), 60, ['A', 'B']],
    ]) {
      semPartida();
      const antes = await abrirJogo();
      await antes.evaluate(([c, t]) => ajustar(c, t), [cargaDaRodada, teto]);
      await pausa(3000);
      await antes.evaluate(() => zerar());
      await pausa(SEGUNDOS * 200);
      const semTransmitir = await antes.evaluate(() => fps());
      await fechar(antes);
      // O jogo abre depois da página que captura, para ficar por cima dela.
      const { pagina, fonte } = await capturar(headless);
      const jogo = await abrirJogo();
      await jogo.evaluate(([c, t]) => ajustar(c, t), [cargaDaRodada, teto]);
      const linhas = [];
      for (const c of caminhos) linhas.push(await trecho(pagina, jogo, c, SEGUNDOS));
      await fechar(jogo);
      await fechar(pagina);
      console.log(`\n${nome} | fonte ${fonte.tamanho} | jogo sem transmitir: ${semTransmitir.toFixed(1)} fps`);
      console.table(linhas);
      if (!headless && linhas.some((l) => l.pagina !== 'hidden')) console.log('ATENÇÃO: a página não ficou escondida; a rodada não vale como coberta.');
      tudo[nome] = linhas;
    }
    const media = (linhas, c, k) => {
      const v = linhas.filter((l) => l.caminho === c).map((l) => l[k]);
      return v.reduce((a, b) => a + b, 0) / v.length;
    };
    for (const [nome, linhas] of Object.entries(tudo)) {
      const razao = (media(linhas, 'B', 'fpsJogo') / media(linhas, 'A', 'fpsJogo')) * 100;
      console.log(`${nome}: jogo em B = ${razao.toFixed(1)}% de A (passa com 97) | captura em B ${media(linhas, 'B', 'fpsFonteDoEnvio').toFixed(1)} fps${nome.endsWith('folga') ? ' (passa com 55)' : ''}`);
    }
  }
} finally {
  for (const n of navegadores) await n.close().catch(() => {});
  servidor.close();
}
