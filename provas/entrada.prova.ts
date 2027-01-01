// A entrada, a sala sem ninguém no ar e a sala cheia, num Chrome de verdade contra o servidor local.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { entrar, fecharTodos } from './cliente';
import { type Aba, CELULAR, conferirCena, conferirDesenho, fecharAbas, fecharChrome, novaAba, PC, PRINTS, TAMANHOS } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-entrada-'));
let endereco: string;
let servidor: { pasta: string; porta: number; estado: string; registro: string };

async function levantar(pasta: string) {
  servidor = {
    pasta,
    porta: await portaLivre(),
    estado: join(temporaria, pasta, 'estado'),
    registro: join(temporaria, pasta, 'registro'),
  };
  endereco = await subir(servidor);
}

afterAll(async () => {
  await fecharChrome();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const campo = (aba: Aba) => aba.page.getByLabel('Seu apelido');
// A volta depois de uma queda espera até 10 s.
const chegou = (aba: Aba) =>
  expect.poll(() => aba.recebidas.some((m) => m.startsWith('{"tipo":"sala"') || m.startsWith('{"tipo":"cheia"')), { timeout: 15_000 });

async function entrarNaSala(apelido: string, aba?: Aba): Promise<Aba> {
  const nova = aba ?? (await novaAba());
  await nova.page.goto(`${endereco}/`);
  await campo(nova).fill(apelido);
  await campo(nova).press('Enter');
  await chegou(nova).toBe(true);
  return nova;
}

const titulo = (aba: Aba, texto: string) => aba.page.getByRole('heading', { name: texto });
const aparece = (aba: Aba, texto: string) => expect.poll(() => titulo(aba, texto).isVisible(), { timeout: 15_000 });
const botao = (aba: Aba, nome: string) => aba.page.getByRole('button', { name: nome, exact: true });
const semSala = 'Sem conexão. Tentando voltar…';

const salvo = (aba: Aba) => aba.page.evaluate(() => localStorage.getItem('goroseitv.apelido'));

describe('o site', () => {
  beforeAll(() => levantar('dist/site'));
  afterAll(parar);
  afterEach(fecharAbas);

  test('quatro pessoas abrem / e chegam à sala só com o apelido, sem nada no endereço', async () => {
    for (const apelido of ['Kaio', 'Jô', 'Nina', 'Léo']) {
      const aba = await entrarNaSala(apelido);
      expect(aba.page.url()).toBe(`${endereco}/`);
      expect(await salvo(aba)).toBe(apelido);
      await expect.poll(() => aba.recebidas.join()).toContain(`"apelido":"${apelido}"`);
      await aparece(aba, 'Ninguém no ar').toBe(true);
      expect(await aba.page.locator('input').count()).toBe(0);
      expect(await botao(aba, apelido).isVisible()).toBe(true);
      expect(aba.erros).toEqual([]);
    }
  });

  test('apelido em branco não entra, e o botão Entrar também serve', async () => {
    const aba = await novaAba();
    await aba.page.goto(`${endereco}/`);
    await campo(aba).fill('   ');
    await aba.page.getByRole('button', { name: 'Entrar' }).click();
    await expect.poll(() => aba.page.locator('#toast').textContent()).toBe('Digite um apelido');
    expect(await salvo(aba)).toBeNull();

    await campo(aba).fill('  Kaio  ');
    await aba.page.getByRole('button', { name: 'Entrar' }).click();
    await chegou(aba).toBe(true);
    expect(await salvo(aba)).toBe('Kaio');
    expect(aba.page.url()).toBe(`${endereco}/`);
  });

  test('o campo ganha foco ao abrir no PC; no celular não, para não abrir o teclado', async () => {
    const pc = await novaAba();
    await pc.page.goto(`${endereco}/`);
    await expect.poll(() => campo(pc).evaluate((c) => c === document.activeElement)).toBe(true);

    const userAgent = 'Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/141.0 Mobile Safari/537.36';
    const telefone = await novaAba(CELULAR, { userAgent, isMobile: true, hasTouch: true });
    await telefone.page.goto(`${endereco}/`);
    await campo(telefone).waitFor();
    expect(await campo(telefone).evaluate((c) => c === document.activeElement)).toBe(false);
  });

  test('passou de 20, avisa e mostra o nome como ficará, na entrada e na troca', async () => {
    const aviso = (aba: Aba) => expect.poll(() => aba.page.locator('#toast').textContent());
    const aba = await novaAba();
    await aba.page.goto(`${endereco}/`);
    await campo(aba).fill('🎮'.repeat(20));
    expect(await aba.page.locator('#toast').textContent()).toBe('');
    await campo(aba).fill('a'.repeat(25));
    await aviso(aba).toBe('Até 20 letras');
    expect(await campo(aba).inputValue()).toBe('a'.repeat(20));
    await campo(aba).press('Enter');
    await chegou(aba).toBe(true);
    expect(await salvo(aba)).toBe('a'.repeat(20));

    await meu(aba).click();
    await botao(aba, 'Trocar apelido').click();
    await aba.page.locator('#toast').evaluate((t) => t.replaceChildren());
    await campo(aba).fill('b'.repeat(25));
    await aviso(aba).toBe('Até 20 letras');
    expect(await campo(aba).inputValue()).toBe('b'.repeat(20));
    await botao(aba, 'Salvar').click();
    expect(await salvo(aba)).toBe('b'.repeat(20));
    expect(aba.erros).toEqual([]);
  });

  test('recarregar não pergunta de novo', async () => {
    const aba = await entrarNaSala('Kaio');
    aba.recebidas.length = 0;
    await aba.page.reload();
    await chegou(aba).toBe(true);
    expect(await campo(aba).count()).toBe(0);
  });

  test('com o armazenamento bloqueado, entra assim mesmo', async () => {
    const aba = await novaAba();
    await aba.page.addInitScript(() => {
      const recusar = () => {
        throw new DOMException('bloqueado', 'SecurityError');
      };
      Storage.prototype.getItem = recusar;
      Storage.prototype.setItem = recusar;
    });
    await entrarNaSala('Kaio', aba);
    expect(await campo(aba).count()).toBe(0);
    expect(aba.erros).toEqual([]);
  });

  test('ninguém no ar: Transmitir e Copiar link no PC, Chamar os amigos na tela estreita', async () => {
    const pc = await entrarNaSala('Kaio');
    await aparece(pc, 'Ninguém no ar').toBe(true);
    expect(await botao(pc, 'Transmitir').isVisible()).toBe(true);
    await pc.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await botao(pc, 'Copiar link').click();
    await expect.poll(() => pc.page.locator('#toast').textContent()).toBe('Link copiado');
    expect(await pc.page.evaluate(() => navigator.clipboard.readText())).toBe(`${endereco}/`);

    const estreita = await entrarNaSala('Nina', await novaAba(CELULAR));
    await aparece(estreita, 'Ninguém no ar').toBe(true);
    expect(await botao(estreita, 'Chamar os amigos').isVisible()).toBe(true);
    // É um PC de janela estreita: Transmitir continua (o celular de verdade está em telas.prova.ts).
    expect(await botao(estreita, 'Transmitir').isVisible()).toBe(true);

    await pc.page.setViewportSize(CELULAR);
    await expect.poll(() => botao(pc, 'Chamar os amigos').isVisible()).toBe(true);
  });

  test.each([
    ['celular pequeno', 320, 568],
    ['celular deitado', 667, 375],
    ['PC estreito e baixo', 630, 320],
    ['PC estreito', 640, 600],
    ['celular em pé', 390, 844],
  ])('%s (%ix%i): os cinco ficam abaixo do texto, que não é coberto', async (_qual, width, height) => {
    const aba = await entrarNaSala('Kaio', await novaAba({ width, height }));
    await aparece(aba, 'Ninguém no ar').toBe(true);
    const medidas = await aba.page.evaluate(() => {
      const caixa = (seletor: string) => (document.querySelector(seletor) as Element).getBoundingClientRect();
      return { texto: caixa('.telao p').bottom, cinco: caixa('.plateia').top, altura: caixa('.plateia').height };
    });
    expect(medidas.cinco).toBeGreaterThanOrEqual(medidas.texto);
    expect(medidas.altura).toBeGreaterThan(50);
    expect(await conferirDesenho(aba.page)).toEqual([]);
    await aba.page.screenshot({ path: `${PRINTS}/vazia-${width}x${height}.png`, animations: 'disabled' });
  });

  test('o 11º vê 10/10 e entra sozinho quando alguém sai', async () => {
    const dez = [];
    for (let i = 1; i <= 10; i++) dez.push(await entrar(endereco, `p${i}`));
    const aba = await entrarNaSala('onze');
    await aparece(aba, 'Sala cheia').toBe(true);
    expect(await aba.page.getByText('10/10').isVisible()).toBe(true);
    expect(await conferirDesenho(aba.page)).toEqual([]);

    await dez[0]?.fechar();
    await aparece(aba, 'Ninguém no ar').toBe(true);
    expect(aba.erros).toEqual([]);
    await fecharTodos();
  });

  test('o servidor cai: avisa, volta sozinho e o aviso some', async () => {
    const aba = await entrarNaSala('Kaio');
    await aparece(aba, 'Ninguém no ar').toBe(true);
    await parar();
    await expect.poll(() => aba.page.getByRole('alert').textContent(), { timeout: 15_000 }).toBe(semSala);
    aba.recebidas.length = 0;
    await subir(servidor);
    await chegou(aba).toBe(true);
    await expect.poll(() => aba.page.getByRole('alert').count()).toBe(0);
  });

  const meu = (aba: Aba) => aba.page.locator('.eu');
  const balao = (aba: Aba) => aba.page.locator('.balao');

  async function trocar(aba: Aba, novo: string) {
    await meu(aba).click();
    await botao(aba, 'Trocar apelido').click();
    await campo(aba).fill(novo);
    await botao(aba, 'Salvar').click();
  }

  test.each([
    ['no PC', PC],
    ['na tela estreita', CELULAR],
  ])('trocar apelido %s: vale na sala, no botão e depois de recarregar', async (_onde, tamanho) => {
    const aba = await entrarNaSala('Kaio', await novaAba(tamanho));
    await aparece(aba, 'Ninguém no ar').toBe(true);
    await meu(aba).click();
    await botao(aba, 'Trocar apelido').click();
    expect(await campo(aba).inputValue()).toBe('Kaio');
    await campo(aba).fill('  Nina ');
    await campo(aba).press('Enter');

    await expect.poll(() => meu(aba).textContent()).toBe('Nina');
    expect(await balao(aba).count()).toBe(0);
    expect(await salvo(aba)).toBe('Nina');
    await expect.poll(() => aba.recebidas.at(-1)).toContain('"apelido":"Nina"');
    expect(aba.page.url()).toBe(`${endereco}/`);

    aba.recebidas.length = 0;
    await aba.page.reload();
    await chegou(aba).toBe(true);
    await expect.poll(() => meu(aba).textContent()).toBe('Nina');
    expect(aba.recebidas.join()).toContain('"apelido":"Nina"');
    expect(aba.erros).toEqual([]);
  });

  test('apelido em branco não troca, e o balão fecha com Esc ou clicando fora', async () => {
    const aba = await entrarNaSala('Kaio');
    await trocar(aba, '   ');
    // Em branco, a caixa continua aberta e diz o que falta.
    await expect.poll(() => aba.page.locator('#toast').textContent()).toBe('Digite um apelido');
    expect(await balao(aba).count()).toBe(1);
    expect(await meu(aba).textContent()).toBe('Kaio');
    expect(await salvo(aba)).toBe('Kaio');
    await aba.page.keyboard.press('Escape');

    await meu(aba).click();
    expect(await meu(aba).getAttribute('aria-expanded')).toBe('true');
    await aba.page.keyboard.press('Escape');
    expect(await balao(aba).count()).toBe(0);
    await meu(aba).click();
    await aba.page.mouse.click(200, 400);
    expect(await balao(aba).count()).toBe(0);
    expect(await meu(aba).getAttribute('aria-expanded')).toBe('false');
  });

  test('apelido com código aparece como texto', async () => {
    const codigo = '<img src=x onerror=>';
    const aba = await entrarNaSala(codigo);
    await expect.poll(() => meu(aba).textContent()).toBe(codigo);
    await trocar(aba, '<b onclick=a()>oi');
    await expect.poll(() => meu(aba).textContent()).toBe('<b onclick=a()>oi');
    await trocar(aba, codigo);
    await expect.poll(() => meu(aba).textContent()).toBe(codigo);
    expect(await meu(aba).locator('span').getAttribute('title')).toBe(codigo);
    expect(await aba.page.locator('#palco img, #palco b[onclick]').count()).toBe(0);
    expect(aba.erros).toEqual([]);
  });

  test('o build do site não leva nada do modo demo', () => {
    const arquivos = readdirSync('dist/site', { recursive: true, withFileTypes: true }).filter((a) => a.isFile());
    for (const arquivo of arquivos) {
      const conteudo = readFileSync(join(arquivo.parentPath, arquivo.name), 'latin1');
      for (const palavra of ['cenas', 'falso', '__prova']) expect(conteudo, arquivo.name).not.toContain(palavra);
    }
  });
});

describe('o demo, com dados falsos e sem servidor', () => {
  beforeAll(() => levantar('dist/demo'));
  afterAll(parar);
  afterEach(fecharAbas);

  test('cena da entrada: o apelido encolhe para caber, sem passar de 28 px', async () => {
    await conferirCena(endereco, 'entrada', async (aba, nome) => {
      expect(await campo(aba).inputValue()).toBe(nome);
      expect(await campo(aba).getAttribute('title')).toBe(nome);
      await expect
        .poll(() =>
          campo(aba).evaluate((el) => {
            const letra = Number.parseFloat(getComputedStyle(el).fontSize);
            return letra >= 28 && (letra === 28 || el.scrollWidth <= el.clientWidth);
          }),
        )
        .toBe(true);
    });
  });

  test('cena de ninguém no ar', async () => {
    await conferirCena(endereco, 'vazia', async (aba, nome) => {
      await aparece(aba, 'Ninguém no ar').toBe(true);
      expect(await aba.page.locator('.eu span').getAttribute('title')).toBe(nome);
      expect(await aba.page.getByRole('alert').count()).toBe(0);
    });
  });

  test('cena com o balão do apelido aberto cabe na janela', async () => {
    mkdirSync(PRINTS, { recursive: true });
    for (const [tamanho, medidas] of Object.entries(TAMANHOS)) {
      const aba = await novaAba(medidas);
      await aba.page.goto(`${endereco}/?cena=vazia&nome=w`);
      await aba.page.locator('.eu').click();
      await botao(aba, 'Trocar apelido').click();
      const caixa = await aba.page.locator('.balao').boundingBox();
      expect(caixa && caixa.x >= 0 && caixa.x + caixa.width <= medidas.width).toBe(true);
      await aba.page.screenshot({ path: `${PRINTS}/balao-w-${tamanho}.png`, animations: 'disabled' });
    }
  });

  test('cena sem conexão', async () => {
    await conferirCena(endereco, 'queda', async (aba) => {
      await aparece(aba, 'Ninguém no ar').toBe(true);
      expect(await aba.page.getByRole('alert').textContent()).toBe(semSala);
    });
  });

  test('cena da sala cheia', async () => {
    await conferirCena(endereco, 'cheia', async (aba) => {
      await aparece(aba, 'Sala cheia').toBe(true);
    });
  });
});
