// A entrada, a sala sem ninguém no ar e a sala cheia, num Chrome de verdade contra o servidor local.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { type Aba, CELULAR, conferirDesenho, fecharAbas, fecharChrome, novaAba, PC } from './navegador';

const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-entrada-'));
// Os prints das cenas, para olhar com os olhos. Fora do git.
const PRINTS = 'logs/cenas';
let endereco: string;

async function levantar(pasta: string) {
  endereco = await subir({
    pasta,
    porta: await portaLivre(),
    estado: join(temporaria, pasta, 'estado'),
    registro: join(temporaria, pasta, 'registro'),
  });
}

afterAll(async () => {
  await fecharChrome();
  rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const campo = (aba: Aba) => aba.page.getByLabel('Seu apelido');
const chegou = (aba: Aba) =>
  expect.poll(() => aba.recebidas.some((m) => m.startsWith('{"tipo":"sala"') || m.startsWith('{"tipo":"cheia"')));

async function entrarNaSala(apelido: string, aba?: Aba): Promise<Aba> {
  const nova = aba ?? (await novaAba());
  await nova.page.goto(`${endereco}/`);
  await campo(nova).fill(apelido);
  await campo(nova).press('Enter');
  await chegou(nova).toBe(true);
  return nova;
}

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
      expect(await aba.page.locator('input[type=password]').count()).toBe(0);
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
});

const NOMES = {
  w: 'W'.repeat(20),
  jo: 'Jô',
  emoji: '🎮🔥 Téo 🌽',
  leo: 'LEOAAAAAAAAAAAO',
  nina: 'xX_NinaGamer_Xx',
};
const TAMANHOS = { pc: PC, cel: CELULAR };

// Abre a cena com cada nome, nos dois tamanhos, guarda o print e confere o desenho.
async function conferirCena(cena: string, olhar: (aba: Aba, nome: string) => Promise<void>) {
  mkdirSync(PRINTS, { recursive: true });
  for (const [tamanho, medidas] of Object.entries(TAMANHOS)) {
    const aba = await novaAba(medidas);
    for (const [chave, nome] of Object.entries(NOMES)) {
      await aba.page.goto(`${endereco}/?cena=${cena}&nome=${chave}`);
      await olhar(aba, nome);
      expect(await conferirDesenho(aba.page), `${cena} ${chave} ${tamanho}`).toEqual([]);
      await aba.page.screenshot({ path: `${PRINTS}/${cena}-${chave}-${tamanho}.png` });
    }
    expect(aba.erros).toEqual([]);
  }
}

describe('o demo, com dados falsos e sem servidor', () => {
  beforeAll(() => levantar('dist/demo'));
  afterAll(parar);
  afterEach(fecharAbas);

  test('cena da entrada: o apelido encolhe para caber, sem passar de 28 px', async () => {
    await conferirCena('entrada', async (aba, nome) => {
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
});
