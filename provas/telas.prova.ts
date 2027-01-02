// As telas da sala, num Chrome de verdade contra o servidor local (build demo, sem internet).
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WebSocketRoute } from 'playwright-core';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import type { Jogo } from '../src/app/demo/fonte-falsa';
import { type Aba, fecharAbas, fecharChrome, CELULAR, comTelaDeMentira, conferirCena, conferirDesenho, jogoDaCor, novaAba, PC, PRINTS } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-telas-'));
let endereco: string;

beforeAll(async () => {
  mkdirSync(PRINTS, { recursive: true });
  endereco = await subir({
    pasta: 'dist/demo',
    porta: await portaLivre(),
    estado: join(temporaria, 'estado'),
    registro: join(temporaria, 'registro'),
  });
});

afterEach(fecharAbas);

afterAll(async () => {
  await fecharChrome();
  await parar();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

// Quem transmite com a página de apoio e a fonte falsa, sem passar pelas telas.
async function transmissor(nome: string, jogo: Jogo): Promise<Aba> {
  const aba = await novaAba();
  await aba.page.goto(`${endereco}/?apoio=${nome}&falso=${jogo}`);
  await aba.page.waitForFunction(() => '__prova' in window);
  await expect
    .poll(() => aba.recebidas.some((m) => m.startsWith('{"tipo":"sala"')), { timeout: 15_000 })
    .toBe(true);
  await aba.page.evaluate(() => (window as never as { __prova: { transmitir(): Promise<boolean> } }).__prova.transmitir());
  await expect.poll(() => aba.recebidas.join()).toContain('"noAr":true');
  return aba;
}

// Uma pessoa no site, como qualquer outra: abre, digita o apelido e entra.
async function pessoa(apelido: string, aba?: Aba): Promise<Aba> {
  const nova = aba ?? (await novaAba());
  await nova.page.goto(`${endereco}/`);
  await nova.page.getByLabel('Seu apelido').fill(apelido);
  await nova.page.getByLabel('Seu apelido').press('Enter');
  return nova;
}

const botao = (aba: Aba, nome: string) => aba.page.getByRole('button', { name: nome, exact: true });
const videos = (aba: Aba) => aba.page.locator('.palco video');
const titulos = (aba: Aba) => aba.page.locator('h2.nome, figcaption .nome').allTextContents();

// A cor do meio da faixa de cima de uma imagem (<video> ou <canvas>).
const cor = (el: Element) => {
  const imagem = el as HTMLVideoElement & HTMLCanvasElement;
  const tela = document.createElement('canvas');
  tela.width = imagem.videoWidth || imagem.width || 1;
  tela.height = imagem.videoHeight || imagem.height || 1;
  const pincel = tela.getContext('2d') as CanvasRenderingContext2D;
  pincel.drawImage(imagem, 0, 0);
  return [...pincel.getImageData(Math.floor(tela.width * 0.8), Math.floor(tela.height * 0.06), 1, 1).data].slice(0, 3);
};
const jogosNaTela = async (aba: Aba) =>
  Promise.all((await videos(aba).all()).map(async (v) => jogoDaCor(await v.evaluate(cor))));
const naTela = (aba: Aba, ...jogos: Jogo[]) => expect.poll(() => jogosNaTela(aba), { timeout: 20_000 }).toEqual(jogos);

const semSom = (aba: Aba) => aba.page.evaluate(() => (window as never as { __prova: { semSom(): void } }).__prova.semSom());
const mudos = (aba: Aba) => videos(aba).evaluateAll((todos) => (todos as HTMLVideoElement[]).map((v) => v.muted));
const avisosDeSom = (aba: Aba) => aba.page.getByText('Sem som', { exact: true }).count();

describe('assistir', () => {
  test('um vídeo, o outro em miniatura; + põe lado a lado, fechar tira, a miniatura troca; tela cheia', async () => {
    const kaio = await transmissor('Kaio', 'moba');
    await transmissor('Nina', 'tiro');
    const leo = await pessoa('Leo');

    // Abre sozinho a mais antiga, com o nome de título e já ouvindo (RN-06).
    await naTela(leo, 'moba');
    expect(await titulos(leo)).toEqual(['Kaio']);
    await expect.poll(() => mudos(leo)).toEqual([false]);
    expect(await avisosDeSom(leo)).toBe(0);
    expect(await videos(leo).evaluate((v: HTMLVideoElement) => getComputedStyle(v).objectFit)).toBe('contain');
    // Sem som na origem: o aviso, o vídeo mudo e nenhum botão de som.
    await semSom(kaio);
    await expect.poll(() => avisosDeSom(leo)).toBe(1);
    expect(await mudos(leo)).toEqual([true]);
    expect(await botao(leo, 'Tirar o som').count()).toBe(0);
    expect(await botao(leo, 'Ouvir este').count()).toBe(0);
    // Quem nunca foi visto é só o nome no escuro (RN-04: nada de imagem ao vivo na miniatura).
    expect(await botao(leo, 'Ver Nina').textContent()).toBe('Nina');
    expect(await leo.page.locator('.mini video, .mini canvas').count()).toBe(0);
    expect(await botao(leo, 'Fechar este').count()).toBe(0);

    await videos(leo).evaluate((v) => Object.assign(v, { marcado: true }));
    await botao(leo, 'Ver Nina junto').click();
    await naTela(leo, 'moba', 'tiro');
    expect(await titulos(leo)).toEqual(['Kaio', 'Nina']);
    expect(await videos(leo).first().evaluate((v) => 'marcado' in v)).toBe(true); // o mesmo <video>
    const [a, b] = await Promise.all((await videos(leo).all()).map((v) => v.boundingBox()));
    expect(a && b && a.x + a.width <= b.x && a.height === b.height).toBe(true);

    await botao(leo, 'Fechar este').nth(1).click();
    await naTela(leo, 'moba');
    // A miniatura guarda o último quadro visto, parado.
    expect(jogoDaCor(await leo.page.locator('.mini canvas').evaluate(cor))).toBe('tiro');

    await botao(leo, 'Ver Nina').click();
    await naTela(leo, 'tiro');
    expect(await titulos(leo)).toEqual(['Nina']);
    expect(jogoDaCor(await leo.page.locator('.mini canvas').evaluate(cor))).toBe('moba');

    await botao(leo, 'Tela cheia').click();
    await expect.poll(() => leo.page.evaluate(() => document.fullscreenElement?.querySelector('video') !== null && document.fullscreenElement !== null)).toBe(true);
    await leo.page.evaluate(() => document.exitFullscreen());

    await leo.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await botao(leo, 'Copiar link').click();
    expect(await leo.page.evaluate(() => navigator.clipboard.readText())).toBe(`${endereco}/`);
    expect(leo.erros).toEqual([]);
  });

  test('tela cheia: com um vídeo, a sala inteira, com nome e saída; com dois, só o vídeo', async () => {
    await transmissor('Kaio', 'moba');
    await transmissor('Nina', 'tiro');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');
    const cheia = leo.page.locator(':fullscreen').last();
    const qual = () => leo.page.evaluate(() => document.fullscreenElement?.tagName ?? null);
    // Os controles somem parados: mexer antes de clicar.
    const apertar = async (alvo: ReturnType<typeof botao>) => {
      await leo.page.mouse.move(600, 300);
      await leo.page.mouse.move(610, 300);
      await alvo.click();
    };

    await apertar(botao(leo, 'Tela cheia'));
    await expect.poll(qual).toBe('DIV');
    expect(await cheia.locator('h2.nome').textContent()).toBe('Kaio');
    await expect.poll(() => botao(leo, 'Sair da tela cheia').count()).toBe(1);
    await apertar(botao(leo, 'Sair da tela cheia'));
    await expect.poll(qual).toBeNull();
    await expect.poll(() => botao(leo, 'Tela cheia').count()).toBe(1);

    await apertar(botao(leo, 'Ver Nina junto'));
    await naTela(leo, 'moba', 'tiro');
    await apertar(botao(leo, 'Tela cheia').first());
    await expect.poll(qual).toBe('FIGURE');
    expect(await cheia.locator('figcaption .nome').textContent()).toBe('Kaio');
    await expect.poll(() => cheia.getByRole('button', { name: 'Sair da tela cheia' }).count()).toBe(1);
    // Saindo pelo Esc, o botão volta ao que era.
    await leo.page.evaluate(() => document.exitFullscreen());
    await expect.poll(() => botao(leo, 'Sair da tela cheia').count()).toBe(0);
    expect(await botao(leo, 'Tela cheia').count()).toBe(2);
    expect(leo.erros).toEqual([]);
  });

  test('um vídeo com som por vez; o botão troca e desliga', async () => {
    await transmissor('Kaio', 'moba');
    await transmissor('Nina', 'tiro');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');
    // Os controles somem parados: mexer antes de clicar.
    const apertar = async (alvo: ReturnType<typeof botao>) => {
      await leo.page.mouse.move(600, 300);
      await leo.page.mouse.move(610, 300);
      await alvo.click();
    };

    await apertar(botao(leo, 'Tirar o som'));
    await expect.poll(() => mudos(leo)).toEqual([true]);
    await apertar(botao(leo, 'Ouvir este'));
    await expect.poll(() => mudos(leo)).toEqual([false]);

    await apertar(botao(leo, 'Ver Nina junto'));
    await naTela(leo, 'moba', 'tiro');
    await expect.poll(() => mudos(leo)).toEqual([true, false]);
    expect(await botao(leo, 'Tirar o som').count()).toBe(1);
    await apertar(botao(leo, 'Ouvir este'));
    await expect.poll(() => mudos(leo)).toEqual([false, true]);
    expect(await conferirDesenho(leo.page)).toEqual([]);
    await leo.page.screenshot({ path: `${PRINTS}/ouvir-dois.png`, animations: 'disabled' });
    expect(leo.erros).toEqual([]);
  });

  test.each([
    ['pc', PC],
    ['cel', CELULAR],
  ])('o navegador recusa tocar: fica mudo e oferece "Ativar o som" (%s)', async (tamanho, medidas) => {
    await transmissor('Kaio', 'moba');
    const aba = await novaAba(medidas);
    // Como um navegador que só toca com som depois de um clique num botão da sala.
    await aba.page.addInitScript(() => {
      const original = HTMLMediaElement.prototype.play;
      let liberado = false;
      addEventListener('click', (e) => (liberado ||= (e.target as Element).closest('[data-a]') !== null), true);
      HTMLMediaElement.prototype.play = function () {
        if (!this.muted && !liberado) return Promise.reject(new DOMException('não', 'NotAllowedError'));
        return original.call(this);
      };
    });
    await pessoa('Leo', aba);
    await naTela(aba, 'moba');
    await expect.poll(() => botao(aba, 'Ativar o som').count()).toBe(1);
    expect(await mudos(aba)).toEqual([true]);
    // Mudo, o vídeo segue andando.
    const andando = () => videos(aba).evaluate((v: HTMLVideoElement) => !v.paused);
    await expect.poll(andando).toBe(true);
    expect(await conferirDesenho(aba.page)).toEqual([]);
    await aba.page.screenshot({ path: `${PRINTS}/ativar-o-som-${tamanho}.png`, animations: 'disabled' });

    await botao(aba, 'Ativar o som').click();
    await expect.poll(() => mudos(aba)).toEqual([false]);
    expect(await botao(aba, 'Ativar o som').count()).toBe(0);
    await expect.poll(andando).toBe(true);
    expect(aba.erros).toEqual([]);
  });

  test('sem conectar, avisa e Tentar de novo traz a imagem', async () => {
    await transmissor('Kaio', 'moba');
    const aba = await novaAba();
    // Sem nenhum quadro, como numa rede que bloqueia a conexão direta.
    await aba.page.addInitScript(() => {
      const original = RTCPeerConnection.prototype.getStats;
      Object.assign(window, {
        __soltar: () => {
          RTCPeerConnection.prototype.getStats = original;
        },
      });
      RTCPeerConnection.prototype.getStats = (async () => new Map()) as never;
    });
    await pessoa('Leo', aba);
    await expect
      .poll(() => aba.page.getByText('Não consegui conectar').count(), { timeout: 45_000, interval: 500 })
      .toBe(1);
    await aba.page.evaluate(() => (window as never as { __soltar(): void }).__soltar());
    await botao(aba, 'Tentar de novo').click();
    await naTela(aba, 'moba');
    expect(await aba.page.getByText('Não consegui conectar').count()).toBe(0);
    expect(aba.erros).toEqual([]);
  });

  test('quem transmitia sai e a sala volta a ficar vazia', async () => {
    const kaio = await transmissor('Kaio', 'moba');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');
    await kaio.page.close();
    await expect.poll(() => leo.page.getByRole('heading', { name: 'Ninguém no ar' }).isVisible()).toBe(true);
    expect(leo.erros).toEqual([]);
  });
});

describe('controles somem parados', () => {
  const tela = (aba: Aba) => aba.page.locator('.m-tela.S');
  const parada = (aba: Aba) => expect.poll(() => tela(aba).evaluate((t) => t.classList.contains('quieto')), { timeout: 5000 });
  const opacidades = (aba: Aba) =>
    aba.page.locator('.S .some').evaluateAll((todos) => todos.map((e) => Number(getComputedStyle(e).opacity)));
  // O botão continua no mesmo lugar, mas o ponteiro não o alcança.
  const recebeClique = (aba: Aba, nome: string) =>
    botao(aba, nome).evaluate((b) => {
      const r = b.getBoundingClientRect();
      return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    });

  test('somem em 2,5 s sem mexer e depois de um clique; voltam ao mexer', async () => {
    await transmissor('Kaio', 'moba');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');

    // Nunca mexeu o mouse nesta tela.
    await parada(leo).toBe(true);
    await expect.poll(() => opacidades(leo)).toEqual([0, 0]);
    expect(await recebeClique(leo, 'Tela cheia')).toBe(false);
    expect(await recebeClique(leo, 'Copiar link')).toBe(false);
    expect(await tela(leo).evaluate((t) => getComputedStyle(t).cursor)).toBe('none');

    const desde = Date.now();
    await leo.page.mouse.move(600, 300);
    await expect.poll(() => opacidades(leo)).toEqual([1, 1]);
    expect(await recebeClique(leo, 'Tela cheia')).toBe(true);
    await parada(leo).toBe(true);
    expect(Date.now() - desde).toBeGreaterThanOrEqual(2400);

    // O foco que o clique deixa no botão não segura.
    await leo.page.mouse.move(610, 300);
    await botao(leo, 'Copiar link').click();
    await parada(leo).toBe(true);
    await expect.poll(() => opacidades(leo)).toEqual([0, 0]);
  });

  test('foco de teclado e balão aberto seguram', async () => {
    await transmissor('Kaio', 'moba');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');

    await leo.page.keyboard.press('Tab');
    const focado = () => leo.page.evaluate(() => Number(getComputedStyle(document.activeElement?.closest('.some') as Element).opacity));
    await parada(leo).toBe(true);
    await expect.poll(focado).toBe(1);

    await leo.page.mouse.move(600, 300);
    await leo.page.locator('.eu').click();
    await new Promise((pronto) => setTimeout(pronto, 3500));
    await parada(leo).toBe(false);
    await leo.page.keyboard.press('Escape');
    await leo.page.mouse.click(600, 300);
    await parada(leo).toBe(true);
    expect(leo.erros).toEqual([]);
  });

  test('no toque, o primeiro toque só mostra', async () => {
    await transmissor('Kaio', 'moba');
    const leo = await pessoa('Leo', await novaAba(CELULAR, { hasTouch: true, isMobile: true }));
    await naTela(leo, 'moba');
    await parada(leo).toBe(true);
    const lugar = (await botao(leo, 'Tela cheia').boundingBox()) as { x: number; y: number };
    await leo.page.touchscreen.tap(lugar.x + 10, lugar.y + 10);
    await expect.poll(() => opacidades(leo)).toEqual([1, 1]);
    expect(await leo.page.evaluate(() => document.fullscreenElement)).toBeNull();
  });
});

const pedidos = (aba: Aba) =>
  aba.page.evaluate(() => (window as never as { __pedidos: { evento: string; audio: unknown }[] }).__pedidos);
const titulo = (aba: Aba, texto: string) => aba.page.getByRole('heading', { name: texto });
const aparece = (aba: Aba, texto: string) => expect.poll(() => titulo(aba, texto).isVisible(), { timeout: 15_000 });
const SOM = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
const CLIQUE = [{ evento: 'click', audio: SOM }];

describe('antes de transmitir', () => {
  test('só na primeira vez; o clique abre a escolha da janela sem esperar nada', async () => {
    const kaio = await pessoa('Kaio', await comTelaDeMentira('moba'));
    const leo = await pessoa('Leo');
    await aparece(kaio, 'Ninguém no ar').toBe(true);

    await botao(kaio, 'Transmitir').click();
    await aparece(kaio, 'Antes de começar').toBe(true);
    expect(await pedidos(kaio)).toEqual([]);
    expect(await conferirDesenho(kaio.page)).toEqual([]);
    await kaio.page.screenshot({ path: `${PRINTS}/antes-pc.png`, animations: 'disabled' });
    await kaio.page.setViewportSize(CELULAR);
    await expect.poll(() => conferirDesenho(kaio.page)).toEqual([]);
    await kaio.page.screenshot({ path: `${PRINTS}/antes-cel.png`, animations: 'disabled' });
    await kaio.page.setViewportSize(PC);

    await botao(kaio, 'Cancelar').click();
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    await botao(kaio, 'Transmitir').click();
    await botao(kaio, 'Escolher janela').click();
    expect(await pedidos(kaio)).toEqual(CLIQUE);
    await naTela(leo, 'moba');
    expect(await kaio.page.evaluate(() => localStorage.getItem('goroseitv.visto'))).not.toBeNull();

    // Da segunda vez, o botão da sala já pede a janela.
    await kaio.page.reload();
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    await botao(kaio, 'Transmitir').click();
    expect(await pedidos(kaio)).toEqual(CLIQUE);
    expect(await titulo(kaio, 'Antes de começar').count()).toBe(0);
    await naTela(leo, 'moba');
    expect(kaio.erros).toEqual([]);
  });

  test('desistir da janela volta à sala, sem erro; quem assistia volta a assistir', async () => {
    await transmissor('Nina', 'tiro');
    const kaio = await pessoa('Kaio', await comTelaDeMentira('moba'));
    await naTela(kaio, 'tiro');
    await botao(kaio, 'Transmitir').click();
    await aparece(kaio, 'Antes de começar').toBe(true);
    // Coberto, o vídeo não é pedido (RN-04).
    await expect.poll(() => kaio.enviadas.map(String).filter((m) => m.includes('"assistir"')).at(-1)).toContain('"vendo":[]');

    await kaio.page.evaluate(() => Object.assign(window, { __desistir: true }));
    await botao(kaio, 'Escolher janela').click();
    await naTela(kaio, 'tiro');
    expect(kaio.enviadas.map(String).some((m) => m.includes('"transmitir"'))).toBe(false);
    expect(await kaio.page.locator('#toast').textContent()).toBe('');
    expect(kaio.erros).toEqual([]);
  });

  test('a captura que falha volta à sala e avisa, com tempo de ler', async () => {
    const kaio = await pessoa('Kaio', await comTelaDeMentira('moba'));
    await botao(kaio, 'Transmitir').click();
    await kaio.page.evaluate(() => Object.assign(window, { __falhar: true }));
    await botao(kaio, 'Escolher janela').click();
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    const aviso = kaio.page.locator('#toast');
    await expect.poll(() => aviso.textContent()).toBe('Não consegui capturar a tela');
    await new Promise((pronto) => setTimeout(pronto, 4000));
    expect(await aviso.textContent()).toBe('Não consegui capturar a tela');
    expect(await aviso.locator('svg').count()).toBe(1); // erro é texto e ícone
    await kaio.page.screenshot({ path: `${PRINTS}/captura-falhou.png` });
    expect(kaio.enviadas.map(String).some((m) => m.includes('"transmitir"'))).toBe(false);
    expect(kaio.erros).toEqual([]);
  });

  test('Esc vale Cancelar', async () => {
    const kaio = await pessoa('Kaio', await comTelaDeMentira('moba'));
    await botao(kaio, 'Transmitir').click();
    await aparece(kaio, 'Antes de começar').toBe(true);
    await kaio.page.keyboard.press('Escape');
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    expect(await pedidos(kaio)).toEqual([]);
    expect(kaio.erros).toEqual([]);
  });
});

describe('você no ar', () => {
  // Já viu o aviso: o botão da sala pede a janela direto.
  async function noAr(apelido: string, jogo: Jogo): Promise<Aba> {
    const aba = await comTelaDeMentira(jogo);
    await aba.page.addInitScript(() => localStorage.setItem('goroseitv.visto', '1'));
    await pessoa(apelido, aba);
    await botao(aba, 'Transmitir').click();
    await expect.poll(() => botao(aba, 'Parar').count()).toBe(1);
    return aba;
  }
  const abertas = (aba: Aba) =>
    aba.enviadas.map(String).filter((m) => m.startsWith('{"tipo":"assistir"')).at(-1) ?? '{"vendo":[]}';

  test('sozinho, a própria tela fica grande; a plateia só aparece para quem transmite, no ponteiro', async () => {
    const kaio = await noAr('Kaio', 'moba');
    await naTela(kaio, 'moba');
    expect(await titulos(kaio)).toEqual(['Sua tela']);
    expect(await kaio.page.getByText('Você está no ar').isVisible()).toBe(true);
    expect(await botao(kaio, 'Transmitir').count()).toBe(0);
    expect(await botao(kaio, '0 assistindo').count()).toBe(1);
    // "Sem som" informa; não é botão.
    expect(await kaio.page.locator('.baloes').getByText('Sem som').count()).toBe(1);
    expect(await botao(kaio, 'Sem som').count()).toBe(0);

    const leo = await pessoa('Leo');
    const bia = await pessoa('Bia');
    await naTela(leo, 'moba');
    await expect.poll(() => botao(kaio, '2 assistindo').count()).toBe(1);
    const lista = kaio.page.getByRole('tooltip');
    await kaio.page.mouse.move(100, 200);
    await expect.poll(() => lista.isVisible()).toBe(false);
    await botao(kaio, '2 assistindo').hover();
    await expect.poll(() => lista.isVisible()).toBe(true);
    expect(await lista.locator('.pessoa').allTextContents()).toEqual(['Leo', 'Bia']);
    // Com o balão aberto, os controles não somem.
    await new Promise((pronto) => setTimeout(pronto, 3500));
    expect(await kaio.page.locator('.m-tela.quieto').count()).toBe(0);
    await kaio.page.mouse.move(100, 200);
    await expect.poll(() => kaio.page.locator('.m-tela.quieto').count(), { timeout: 5000 }).toBe(1);

    // Quem assiste não tem balão nem vê quem mais está ali.
    for (const aba of [leo, bia]) {
      expect(await aba.page.locator('.baloes, [role=tooltip]').count()).toBe(0);
      expect(await aba.page.getByText(/assistindo/i).count()).toBe(0);
      expect(await botao(aba, 'Parar').count()).toBe(0);
    }
    expect(await leo.page.getByText('Bia').count()).toBe(0);
    for (const aba of [kaio, leo, bia]) expect(aba.erros).toEqual([]);
  });

  test('vendo um amigo, a própria tela é miniatura; um clique a deixa grande e outro volta', async () => {
    await transmissor('Nina', 'tiro');
    const kaio = await noAr('Kaio', 'moba');
    await naTela(kaio, 'tiro');
    expect(await titulos(kaio)).toEqual(['Nina']);
    const mini = kaio.page.locator('.mini video');
    await expect.poll(async () => jogoDaCor(await mini.evaluate(cor))).toBe('moba'); // a própria, ao vivo

    await botao(kaio, 'Sua tela').click();
    await naTela(kaio, 'moba');
    expect(await titulos(kaio)).toEqual(['Sua tela']);
    // A outra vira miniatura parada, e nada dela é pedido (RN-04).
    expect(abertas(kaio)).toContain('"vendo":[]');
    expect(jogoDaCor(await kaio.page.locator('.mini canvas').evaluate(cor))).toBe('tiro');

    await botao(kaio, 'Ver Nina').click();
    await naTela(kaio, 'tiro');
    expect(kaio.erros).toEqual([]);
  });

  test('parar, ou o "Parar de compartilhar" do navegador, mostra que saiu e deixa voltar', async () => {
    const kaio = await noAr('Kaio', 'moba');
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');

    await botao(kaio, 'Parar').click();
    await aparece(kaio, 'Você saiu do ar').toBe(true);
    await aparece(leo, 'Ninguém no ar').toBe(true);
    await botao(kaio, 'Transmitir de novo').click();
    await naTela(leo, 'moba');
    await expect.poll(() => botao(kaio, 'Parar').count()).toBe(1);

    await kaio.page.evaluate(() => (window as never as { __faixa: EventTarget }).__faixa.dispatchEvent(new Event('ended')));
    await aparece(kaio, 'Você saiu do ar').toBe(true);
    await aparece(leo, 'Ninguém no ar').toBe(true);
    await botao(kaio, 'Voltar à sala').click();
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    expect(kaio.erros).toEqual([]);
  });
});

describe('celular só assiste', () => {
  const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36';
  const DEITADO = { width: 844, height: 390 };
  const nadaDeTransmitir = async (aba: Aba) =>
    expect(await aba.page.evaluate(() => document.body.innerHTML)).not.toMatch(/Transmitir|assistindo|Parar/);

  const telefone = (tamanho: { width: number; height: number }) =>
    novaAba(tamanho, { userAgent: ANDROID, isMobile: true, hasTouch: true });
  // Um navegador de mesa sem captura de tela também só assiste.
  const semCaptura = async (tamanho: { width: number; height: number }) => {
    const aba = await novaAba(tamanho);
    await aba.page.addInitScript(() => {
      delete (MediaDevices.prototype as { getDisplayMedia?: unknown }).getDisplayMedia;
    });
    return aba;
  };

  test.each([
    ['em pé', telefone, CELULAR],
    ['deitado', telefone, DEITADO],
    ['sem captura de tela, no tamanho de PC', semCaptura, PC],
  ])('%s: nenhum Transmitir, e a sala vazia chama os amigos', async (_como, abrir, tamanho) => {
    const leo = await pessoa('Leo', await abrir(tamanho));
    await aparece(leo, 'Ninguém no ar').toBe(true);
    expect(await botao(leo, 'Chamar os amigos').isVisible()).toBe(true);
    await nadaDeTransmitir(leo);
    expect(await conferirDesenho(leo.page)).toEqual([]);
    await leo.page.screenshot({ path: `${PRINTS}/celular-vazia-${tamanho.width}.png`, animations: 'disabled' });
    expect(leo.enviadas.map(String).find((m) => m.includes('"entrar"'))).toContain('"aparelho":"celular"');

    await transmissor('Kaio', 'moba');
    await naTela(leo, 'moba');
    await nadaDeTransmitir(leo);
    expect(await conferirDesenho(leo.page)).toEqual([]);
    await leo.page.screenshot({ path: `${PRINTS}/celular-um-${tamanho.width}.png`, animations: 'disabled' });
    expect(leo.erros).toEqual([]);
  });
});

// A sala falsa: até `cair`, a ligação é a de verdade; a seguinte recebe só o que a prova manda.
describe('transmitindo, sem lugar na sala', () => {
  const AINDA = 'Sua tela ainda está sendo capturada';
  const capturando = (aba: Aba) =>
    aba.page.evaluate(() => (window as never as { __faixa: MediaStreamTrack }).__faixa.readyState);
  const abertas = (aba: Aba) =>
    aba.page.evaluate(
      () => (window as never as { __pares: RTCPeerConnection[] }).__pares.filter((p) => p.connectionState !== 'closed').length,
    );

  async function noArComSalaFalsa(responder: (socket: WebSocketRoute) => void) {
    const kaio = await comTelaDeMentira('moba');
    await kaio.page.addInitScript(() => {
      localStorage.setItem('goroseitv.visto', '1');
      const pares: RTCPeerConnection[] = [];
      const Original = RTCPeerConnection;
      Object.assign(window, {
        __pares: pares,
        RTCPeerConnection: class extends Original {
          constructor(opcoes?: RTCConfiguration) {
            super(opcoes);
            pares.push(this);
          }
        },
      });
    });
    let falsa = false;
    let real: WebSocketRoute | undefined;
    await kaio.page.routeWebSocket(/\/api\/ws/, (socket) => {
      if (falsa) return responder(socket);
      socket.connectToServer();
      real = socket;
    });
    await pessoa('Kaio', kaio);
    await botao(kaio, 'Transmitir').click();
    const leo = await pessoa('Leo');
    await naTela(leo, 'moba');
    await expect.poll(() => abertas(kaio)).toBe(1);
    const cair = async () => {
      falsa = true;
      await real?.close({ code: 1001 });
    };
    return { kaio, cair };
  }

  async function conferir(kaio: Aba) {
    await aparece(kaio, 'Sala cheia').toBe(true);
    expect(await abertas(kaio)).toBe(0);
    expect(await kaio.page.getByText(AINDA).isVisible()).toBe(true);
    expect(await capturando(kaio)).toBe('live');
    for (const tamanho of [PC, CELULAR]) {
      await kaio.page.setViewportSize(tamanho);
      await expect.poll(() => conferirDesenho(kaio.page)).toEqual([]);
      await kaio.page.screenshot({ path: `${PRINTS}/cheia-capturando-${tamanho.width}.png`, animations: 'disabled' });
    }
    await botao(kaio, 'Parar').click();
    await expect.poll(() => capturando(kaio)).toBe('ended');
    await expect.poll(() => botao(kaio, 'Parar').count()).toBe(0);
    expect(await kaio.page.getByText(AINDA).count()).toBe(0);
    await aparece(kaio, 'Sala cheia').toBe(true);
    expect(kaio.erros).toEqual([]);
  }

  test('sala e fila lotadas (4009): os envios fecham e dá para parar', async () => {
    const { kaio, cair } = await noArComSalaFalsa((socket) => {
      socket.onMessage(() => socket.close({ code: 4009 }));
    });
    await cair();
    await conferir(kaio);
  });

  test('na fila: dá para parar', async () => {
    const { kaio, cair } = await noArComSalaFalsa((socket) => {
      socket.onMessage((m) => {
        if (String(m).includes('"entrar"')) socket.send('{"tipo":"cheia","max":10}');
      });
    });
    await cair();
    await conferir(kaio);
  });
});

describe('a página dos quatro (demo)', () => {
  test('em 390 px nada vaza para o lado, e os botões ficam dentro do quadro', async () => {
    const aba = await novaAba(CELULAR);
    await aba.page.goto(`${endereco}/quatro.html`);
    await expect.poll(() => aba.page.locator('section header').count()).toBe(4);
    const fora = await aba.page.evaluate(() =>
      [...document.querySelectorAll('section')].flatMap((quadro) => {
        const q = quadro.getBoundingClientRect();
        return [...quadro.querySelectorAll('button')]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return r.left < q.left || r.right > q.right || q.right > innerWidth;
          })
          .map((b) => `${quadro.dataset.pessoa}: ${b.textContent}`);
      }),
    );
    expect(fora).toEqual([]);
    expect(await aba.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

// RN-17: transmitir depende de ser PC ou celular, nunca da largura da janela.
describe('janela de PC estreita', () => {
  test.each([
    [640, 600],
    [630, 320], // o quadro da página dos quatro
    [390, 844],
    [320, 568],
  ])('%ix%i: Transmitir continua ali, sem cobrir nada, e leva ao ar', async (width, height) => {
    const kaio = await pessoa('Kaio', await comTelaDeMentira('moba', { width, height }));
    await aparece(kaio, 'Ninguém no ar').toBe(true);
    expect(await botao(kaio, 'Transmitir').isVisible()).toBe(true);
    expect(await conferirDesenho(kaio.page)).toEqual([]);
    await kaio.page.screenshot({ path: `${PRINTS}/estreita-vazia-${width}x${height}.png`, animations: 'disabled' });

    // Com alguém no ar, o botão fica no topo da sala.
    await transmissor('Nina', 'tiro');
    await naTela(kaio, 'tiro');
    expect(await botao(kaio, 'Transmitir').isVisible()).toBe(true);
    expect(await conferirDesenho(kaio.page)).toEqual([]);
    await kaio.page.screenshot({ path: `${PRINTS}/estreita-um-${width}x${height}.png`, animations: 'disabled' });

    await botao(kaio, 'Transmitir').click();
    await aparece(kaio, 'Antes de começar').toBe(true);
    await kaio.page.screenshot({ path: `${PRINTS}/estreita-antes-${width}x${height}.png`, animations: 'disabled' });
    expect(await conferirDesenho(kaio.page)).toEqual([]);
    await botao(kaio, 'Escolher janela').click();
    await expect.poll(() => botao(kaio, 'Parar').count()).toBe(1);
    await kaio.page.screenshot({ path: `${PRINTS}/estreita-noar-${width}x${height}.png`, animations: 'disabled' });
    expect(await conferirDesenho(kaio.page)).toEqual([]);
    expect(kaio.erros).toEqual([]);
  });
});

// As cenas do demo, com os cinco nomes, no PC e na tela estreita.
describe('cenas de quem assiste', () => {
  // Nenhuma imagem é cortada: cada vídeo com quadro, contido, e dentro da janela.
  const inteiros = (aba: Aba) =>
    videos(aba).evaluateAll((todos) =>
      (todos as HTMLVideoElement[]).map((v) => {
        const r = v.getBoundingClientRect();
        const dentro = r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5;
        return v.videoWidth > 0 && getComputedStyle(v).objectFit === 'contain' && dentro && r.height > 60;
      }),
    );

  const cenas = [
    ['um', 1],
    ['dois', 2],
    ['quatro', 4],
    ['falhou', 1],
    ['queda-ar', 1],
  ] as const;

  test.each(cenas)('%s', async (cena, quantos) => {
    await conferirCena(endereco, cena, async (aba, nome) => {
      await expect.poll(() => inteiros(aba)).toEqual(Array(quantos).fill(true));
      expect((await titulos(aba))[0]).toBe(nome);
      expect(await aba.page.locator('.palco .nome, h2.nome').first().getAttribute('title')).toBe(nome);
    });
  });
});

describe('cenas de quem está no ar', () => {
  test.each([
    ['noar', 'Nome'],
    ['noar-so', 'Sua tela'],
  ])('%s: balões, e a lista de quem assiste cabe na janela', async (cena) => {
    await conferirCena(endereco, cena, async (aba, nome) => {
      await expect.poll(() => videos(aba).evaluateAll((v) => (v as HTMLVideoElement[]).map((x) => x.videoWidth > 0))).toEqual([true]);
      expect((await titulos(aba))[0]).toBe(cena === 'noar' ? nome : 'Sua tela');
      const quantos = cena === 'noar' ? '2 assistindo' : '0 assistindo';
      await botao(aba, quantos).hover();
      const lista = aba.page.getByRole('tooltip');
      await expect.poll(() => lista.isVisible()).toBe(true);
      await expect
        .poll(() =>
          lista.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && r.top >= 0;
          }),
        )
        .toBe(true);
      await aba.page.screenshot({ path: `${PRINTS}/${cena}-quem-${aba.page.viewportSize()?.width}.png` });
      await aba.page.mouse.move(2, 2);
      await expect.poll(() => lista.isVisible(), nome).toBe(false);
    });
  });

  test('saiu', async () => {
    await conferirCena(endereco, 'saiu', async (aba) => {
      await aparece(aba, 'Você saiu do ar').toBe(true);
    });
  });
});
