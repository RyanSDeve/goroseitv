// A rede de mentira que as provas de queda usam: ela precisa cortar e apertar de verdade.
import { createSocket } from 'node:dgram';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { networkInterfaces, tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, describe, expect, test } from 'vitest';
import { parar, portaLivre, subir } from '../scripts/local.mjs';
import { argumentos, fecharAbas, fecharChrome, novaAba, PC } from './navegador';
import { criarRede, fecharRedes, type Rede } from './rede';

const pausa = (ms: number) => new Promise((pronto) => setTimeout(pronto, ms));

afterEach(async () => {
  await fecharAbas();
  await fecharRedes();
});

describe('o caminho da sala (TCP)', () => {
  const site = createServer((_, resposta) => resposta.end('oi'));
  const porta = new Promise<number>((pronto) =>
    site.listen(0, '127.0.0.1', () => pronto((site.address() as { port: number }).port)),
  );
  afterAll(() => {
    site.closeAllConnections();
    site.close();
  });

  const pedir = (rede: Rede) =>
    fetch(rede.endereco, { signal: AbortSignal.timeout(1000), headers: { Connection: 'close' } }).then((r) => r.text());

  test('passa, some enquanto cortado e volta ao religar', async () => {
    const rede = await criarRede(await porta);
    expect(await pedir(rede)).toBe('oi');
    rede.cortar();
    await expect(pedir(rede)).rejects.toThrow();
    rede.religar();
    expect(await pedir(rede)).toBe('oi');
  });
});

describe('o caminho do vídeo (UDP)', () => {
  // O endereço que o Chrome anuncia é o da placa de rede; o pacote não sai desta máquina.
  const ip = Object.values(networkInterfaces())
    .flat()
    .find((i) => i?.family === 'IPv4' && !i.internal)?.address as string;

  async function ponta() {
    const socket = createSocket('udp4');
    await new Promise<void>((pronto) => socket.bind(0, ip, pronto));
    let recebidos = 0;
    socket.on('message', () => recebidos++);
    const porta = socket.address().port;
    return {
      socket,
      candidato: `candidate:1 1 udp 2122260223 ${ip} ${porta} typ host generation 0`,
      mandar: (para: string, tamanho = 100) => {
        const partes = para.split(' ');
        socket.send(Buffer.alloc(tamanho), Number(partes[5]), partes[4]);
      },
      recebidos: () => recebidos,
    };
  }

  async function par() {
    const [redeA, redeB] = [await criarRede(1), await criarRede(1)];
    const [a, b] = [await ponta(), await ponta()];
    redeA.meu(a.candidato);
    redeB.meu(b.candidato);
    // Cada lado recebe o candidato do outro já com a porta trocada.
    const [paraA, paraB] = [await redeB.trocar(a.candidato), await redeA.trocar(b.candidato)] as [string, string];
    expect(paraA).not.toBe(a.candidato);
    const fim = () => {
      a.socket.close();
      b.socket.close();
    };
    return { redeA, redeB, a, b, paraA, paraB, fim };
  }

  test('os dois sentidos passam pelo meio, e cortar um lado para os dois', async () => {
    const { redeA, a, b, paraA, paraB, fim } = await par();
    b.mandar(paraA);
    await pausa(50);
    a.mandar(paraA); // a resposta, por onde chegou
    await pausa(50);
    a.mandar(paraB);
    await pausa(50);
    expect([a.recebidos(), b.recebidos()]).toEqual([1, 2]);

    redeA.cortar();
    b.mandar(paraA);
    a.mandar(paraB);
    await pausa(100);
    expect([a.recebidos(), b.recebidos()]).toEqual([1, 2]);

    redeA.religar();
    b.mandar(paraA);
    await pausa(50);
    expect(a.recebidos()).toBe(2);
    fim();
  });

  test('limitar aperta só o que aquele lado manda', async () => {
    const { redeA, a, b, paraA, paraB, fim } = await par();
    redeA.limitar(80); // 10 kB por segundo
    for (let i = 0; i < 100; i++) {
      a.mandar(paraB, 1000);
      b.mandar(paraA, 1000);
      await pausa(10);
    }
    await pausa(100);
    expect(b.recebidos()).toBeGreaterThan(3);
    expect(b.recebidos()).toBeLessThan(35);
    expect(a.recebidos()).toBeGreaterThan(90);
    fim();
  });
});

describe('no Chrome', () => {
  const temporaria = mkdtempSync(join(tmpdir(), 'goroseitv-rede-'));
  afterAll(async () => {
    await fecharChrome();
    await parar();
    rmSync(temporaria, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  });

  test('o vídeo passa pelo intermediário, para quando cortado e volta', async () => {
    argumentos.push('--disable-features=WebRtcHideLocalIpsWithMdns');
    const porta = await portaLivre();
    await subir({ pasta: 'dist/demo', porta, estado: join(temporaria, 'estado'), registro: join(temporaria, 'registro') });

    const pessoa = async (apelido: string, jogo: string) => {
      const rede = await criarRede(porta);
      const aba = await novaAba(PC);
      await rede.vestir(aba.page);
      await aba.page.goto(`${rede.endereco}/?apoio=${apelido}&falso=${jogo}`);
      await aba.page.waitForFunction(() => '__prova' in window);
      return { rede, page: aba.page };
    };
    type Estado = { eu: string | null; vistas: { estado: string; bytes?: number }[] };
    const estado = (p: { page: import('playwright-core').Page }) =>
      p.page.evaluate(() => (window as never as { __prova: { estado(): Promise<Estado> } }).__prova.estado());

    const kaio = await pessoa('Kaio', 'moba');
    await expect.poll(async () => (await estado(kaio)).eu, { timeout: 15_000 }).not.toBeNull();
    await kaio.page.evaluate(() => (window as never as { __prova: { transmitir(): Promise<boolean> } }).__prova.transmitir());
    const leo = await pessoa('Leo', 'tiro');
    await expect.poll(async () => (await estado(leo)).vistas[0]?.estado, { timeout: 20_000 }).toBe('vendo');

    const bytes = async () => (await estado(leo)).vistas[0]?.bytes ?? 0;
    const chegou = async (ms: number) => {
      const antes = await bytes();
      await pausa(ms);
      return (await bytes()) - antes;
    };
    expect(await chegou(1000)).toBeGreaterThan(10_000);
    expect(kaio.rede.passados()).toBeGreaterThan(0);
    leo.rede.cortar();
    await pausa(500);
    expect(await chegou(2000)).toBe(0);
    leo.rede.religar();
    await expect.poll(() => chegou(1000), { timeout: 15_000 }).toBeGreaterThan(10_000);
  });
});
