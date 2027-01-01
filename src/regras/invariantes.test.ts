// Sorteia sequências de ações e confere, depois de cada uma, o que nunca pode deixar de valer.
import { describe, expect, it } from 'vitest';
import { entrar, type Pessoa, type Sala, sair, type Vendo } from './sala';
import { podeSinalizar } from './sinais';
import { assistir, mudarEstado, parar, transmitir, visaoPara } from './transmissao';

const SEMENTE = 20261231;
const SEQUENCIAS = 2000;
const CONEXOES = ['c1', 'c2', 'c3'];
const ESTADOS = ['normal', 'parada', 'espera'] as const;
const IDS = Array.from({ length: 23 }, (_, i) => `p${i}`); // 20 cabem; os outros batem na porta

// mulberry32: a mesma semente dá as mesmas sequências.
function sorteio(semente: number) {
  let estado = semente;
  return (ate: number): number => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * ate);
  };
}

const vendoDe = (de: Pessoa, id: string, conexao: string) => de.vendo.some((v) => v.id === id && v.conexao === conexao);

// Devolve o que estiver quebrado; vazio é o esperado. Um `expect` por par deixaria o teste lento.
function quebras(sala: Sala): string[] {
  const achadas: string[] = [];
  const pessoas = new Map(sala.map((p) => [p.id, p]));
  if (sala.filter((p) => p.fase === 'sala').length > 10) achadas.push('mais de 10 na sala');
  for (const p of sala) {
    if (p.fase === 'fila' && (p.noAr || p.vendo.length)) achadas.push(`${p.id} na fila transmite ou assiste`);
    if (p.aparelho === 'celular' && p.noAr) achadas.push(`${p.id} é celular e está no ar`);
    if (p.vendo.length > 4) achadas.push(`${p.id} vê mais de 4`);
    for (const v of p.vendo) {
      if (v.id === p.id || !pessoas.get(v.id)?.noAr) achadas.push(`${p.id} assiste a quem não pode: ${v.id}`);
    }
    const { plateia, transmissoes } = visaoPara(sala, p.id);
    for (const t of transmissoes) {
      const noAr = pessoas.get(t.id)?.noAr;
      if (t.som !== noAr?.som || t.estado !== noAr.estado) achadas.push(`${p.id} vê errado o som ou o estado de ${t.id}`);
    }
    if (!p.noAr && plateia.length) achadas.push(`${p.id} não transmite e recebeu plateia`);
  }
  const conhecidos = [...pessoas.keys(), 'nada'];
  for (const de of conhecidos) {
    for (const para of conhecidos) {
      const a = pessoas.get(de);
      const b = pessoas.get(para);
      for (const conexao of CONEXOES) {
        const devido =
          de !== para &&
          a?.fase === 'sala' &&
          b?.fase === 'sala' &&
          ((a.noAr !== null && vendoDe(b, de, conexao)) || (b.noAr !== null && vendoDe(a, para, conexao)));
        if (podeSinalizar(sala, { de, para, conexao }) !== devido) achadas.push(`sinal ${de}>${para} ${conexao}`);
      }
    }
  }
  return achadas;
}

describe('invariantes', () => {
  it('valem depois de cada ação em 2.000 sequências sorteadas', () => {
    const ate = sorteio(SEMENTE);
    const um = <T>(lista: readonly T[]): T => lista[ate(lista.length)] as T;
    let relogio = 0;
    const chegar = (sala: Sala, id: string): Sala =>
      entrar(sala, { id, apelido: id, aparelho: ate(5) ? 'pc' : 'celular', agora: ++relogio }).sala;

    // Quantas vezes cada situação apareceu: sem isso o teste poderia passar sem exercitar nada.
    const vistos = { fila: 0, plateia: 0, mutuo: 0, espera: 0 };

    for (let n = 0; n < SEQUENCIAS; n++) {
      let sala: Sala = IDS.slice(0, ate(IDS.length + 1)).reduce(chegar, [] as Sala);
      for (let passo = 0; passo < 20; passo++) {
        // Quase sempre alguém que está na sala; às vezes um id qualquer.
        const alguem = () => (sala.length && ate(8) ? um(sala).id : um(IDS));
        const noAr = () => sala.filter((p) => p.noAr).map((p) => p.id);
        const id = alguem();
        const acao = ate(11);
        if (acao === 0) sala = chegar(sala, um(IDS));
        else if (acao === 1) sala = sair(sala, id);
        else if (acao <= 4) sala = transmitir(sala, id, { som: ate(2) === 0, agora: ++relogio }).sala;
        else if (acao === 10) sala = mudarEstado(sala, noAr().length && ate(4) ? um(noAr()) : id, um(ESTADOS));
        else if (acao === 5) sala = parar(sala, id);
        else {
          const pedido: Vendo[] = Array.from({ length: ate(7) }, () => ({
            id: noAr().length && ate(4) ? um(noAr()) : alguem(),
            conexao: um(CONEXOES),
          }));
          sala = assistir(sala, id, pedido);
        }
        const achadas = quebras(sala);
        if (achadas.length) expect(achadas, `sequência ${n}, passo ${passo}`).toEqual([]);
      }
      if (sala.some((p) => p.fase === 'fila')) vistos.fila++;
      if (sala.some((p) => p.noAr && p.noAr.estado !== 'normal')) vistos.espera++;
      if (sala.some((p) => p.noAr && visaoPara(sala, p.id).plateia.length)) vistos.plateia++;
      if (sala.some((p) => p.noAr && p.vendo.some((v) => sala.find((o) => o.id === v.id)?.vendo.some((w) => w.id === p.id))))
        vistos.mutuo++;
    }

    expect(vistos.fila).toBeGreaterThan(100);
    expect(vistos.plateia).toBeGreaterThan(100);
    expect(vistos.mutuo).toBeGreaterThan(10);
    expect(vistos.espera).toBeGreaterThan(100);
  }, 60_000);
});
