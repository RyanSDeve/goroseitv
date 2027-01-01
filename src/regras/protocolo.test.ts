import { describe, expect, it } from 'vitest';
import { FECHAMENTO, lerDaSala, lerDoNavegador, VERSAO } from './protocolo';

const ler = (mensagem: unknown) => lerDoNavegador(JSON.stringify(mensagem));
const lerSala = (mensagem: unknown) => lerDaSala(JSON.stringify(mensagem));

const id36 = 'a'.repeat(36);
const oferta = { descricao: { type: 'offer', sdp: 'v=0' } };
const candidato = {
  candidato: { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: 'abc' },
};
const sinal = { tipo: 'sinal', para: 'p1', conexao: 'c1', dados: oferta };
const visao = {
  voce: { id: 'eu', apelido: 'Jô', noAr: false },
  transmissoes: [{ id: 'p1', apelido: 'Nina', desde: 10, som: true, estado: 'parada' }],
  plateia: [{ id: 'p2', apelido: 'Leo', conexao: 'c1' }],
};

describe('lerDoNavegador', () => {
  it.each([
    { tipo: 'entrar', versao: VERSAO, apelido: 'Jô', aparelho: 'pc' },
    { tipo: 'entrar', versao: VERSAO, apelido: 'Jô', aparelho: 'celular' },
    { tipo: 'entrar', versao: VERSAO, apelido: 'Jô', aparelho: 'pc', volta: { id: 'p1', chave: id36 } },
    { tipo: 'apelido', apelido: 'Nina' },
    { tipo: 'transmitir', som: false },
    { tipo: 'transmitir', som: true },
    { tipo: 'estado', estado: 'normal' },
    { tipo: 'estado', estado: 'parada' },
    { tipo: 'estado', estado: 'espera' },
    { tipo: 'parar' },
    { tipo: 'assistir', vendo: [] },
    { tipo: 'assistir', vendo: [{ id: 'p1', conexao: 'c1' }] },
    sinal,
    { ...sinal, dados: { descricao: { type: 'answer', sdp: 'v=0' } } },
    { ...sinal, dados: candidato },
    { ...sinal, dados: { candidato: { candidate: '', sdpMid: null, sdpMLineIndex: null } } },
  ])('aceita $tipo válido', (mensagem) => {
    expect(ler(mensagem)).toEqual(mensagem);
  });

  it('está na versão 2', () => {
    expect(VERSAO).toBe(2);
  });

  it('entrega a versão antiga para a sala poder fechar com 4001', () => {
    expect(ler({ tipo: 'entrar', versao: 0, apelido: 'Jô', aparelho: 'pc' })).toMatchObject({ versao: 0 });
  });

  it.each([
    ['JSON quebrado', '{"tipo":'],
    ['texto vazio', ''],
    ['null', 'null'],
    ['número solto', '7'],
    ['lista no lugar de objeto', '[{"tipo":"parar"}]'],
    ['tipo desconhecido', '{"tipo":"remover"}'],
    ['tipo herdado de objeto', '{"tipo":"toString"}'],
    ['tipo __proto__', '{"tipo":"__proto__"}'],
    ['mensagem escondida em __proto__', '{"__proto__":{"tipo":"parar"}}'],
  ])('recusa %s', (_, texto) => {
    expect(lerDoNavegador(texto)).toBeNull();
  });

  it.each([
    ['volta que não é objeto', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'pc', volta: 'p1' }],
    ['volta nula', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'pc', volta: null }],
    ['volta sem chave', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'pc', volta: { id: 'p1' } }],
    ['volta com id estranho', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'pc', volta: { id: "p'1", chave: 'c' } }],
    ['volta com chave grande', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'pc', volta: { id: 'p1', chave: 'c'.repeat(37) } }],
    ['número no apelido', { tipo: 'apelido', apelido: 7 }],
    ['número na versão como texto', { tipo: 'entrar', versao: '1', apelido: 'Jô', aparelho: 'pc' }],
    ['aparelho desconhecido', { tipo: 'entrar', versao: 1, apelido: 'Jô', aparelho: 'tv' }],
    ['som que não é booleano', { tipo: 'transmitir', som: 1 }],
    ['som faltando', { tipo: 'transmitir' }],
    ['estado desconhecido', { tipo: 'estado', estado: 'pausada' }],
    ['estado faltando', { tipo: 'estado' }],
    ['número no id de quem é visto', { tipo: 'assistir', vendo: [{ id: 1, conexao: 'c1' }] }],
    ['vendo que não é lista', { tipo: 'assistir', vendo: { id: 'p1', conexao: 'c1' } }],
    ['item de vendo nulo', { tipo: 'assistir', vendo: [null] }],
    ['número no destino', { ...sinal, para: 7 }],
    ['conexão com caractere estranho', { ...sinal, conexao: 'c 1' }],
    ['id vazio', { ...sinal, para: '' }],
    ['sinal sem dados', { tipo: 'sinal', para: 'p1', conexao: 'c1' }],
    ['dados com descrição e candidato juntos', { ...sinal, dados: { ...oferta, ...candidato } }],
    ['descrição que não é offer nem answer', { ...sinal, dados: { descricao: { type: 'rollback', sdp: '' } } }],
    ['número no sdp', { ...sinal, dados: { descricao: { type: 'offer', sdp: 1 } } }],
    ['número no candidato', { ...sinal, dados: { candidato: { candidate: 1 } } }],
    ['texto no índice do candidato', { ...sinal, dados: { candidato: { candidate: '', sdpMLineIndex: '0' } } }],
  ])('recusa %s', (_, mensagem) => {
    expect(ler(mensagem)).toBeNull();
  });

  it('aceita 4 em vendo e recusa 5', () => {
    const vendo = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, conexao: 'c' }));
    expect(ler({ tipo: 'assistir', vendo: vendo(4) })).not.toBeNull();
    expect(ler({ tipo: 'assistir', vendo: vendo(5) })).toBeNull();
  });

  it('aceita id e conexão de 36 caracteres e recusa 37', () => {
    expect(ler({ ...sinal, para: id36, conexao: id36 })).not.toBeNull();
    expect(ler({ ...sinal, para: `${id36}a` })).toBeNull();
    expect(ler({ ...sinal, conexao: `${id36}a` })).toBeNull();
    expect(ler({ tipo: 'assistir', vendo: [{ id: `${id36}a`, conexao: 'c' }] })).toBeNull();
  });

  it('aceita texto de 65.536 caracteres e recusa um acima', () => {
    const base = JSON.stringify({ tipo: 'parar' });
    expect(lerDoNavegador(base.padEnd(65_536))).toEqual({ tipo: 'parar' });
    expect(lerDoNavegador(base.padEnd(65_537))).toBeNull();
  });

  it('descarta campo desconhecido em todos os níveis', () => {
    expect(
      lerDoNavegador('{"tipo":"parar","de":"outro","__proto__":{"admin":true}}'),
    ).toStrictEqual({ tipo: 'parar' });
    expect(ler({ tipo: 'assistir', vendo: [{ id: 'p1', conexao: 'c1', extra: 1 }] })).toStrictEqual({
      tipo: 'assistir',
      vendo: [{ id: 'p1', conexao: 'c1' }],
    });
    expect(
      ler({ ...sinal, de: 'outro', dados: { extra: 1, descricao: { type: 'offer', sdp: 'v=0', extra: 1 } } }),
    ).toStrictEqual(sinal);
  });
});

describe('lerDaSala', () => {
  it.each([
    { tipo: 'sala', visao },
    { tipo: 'cheia', max: 10 },
    { tipo: 'chave', chave: id36 },
    { tipo: 'sinal', de: 'p1', conexao: 'c1', dados: oferta },
    { tipo: 'sinal', de: 'p1', conexao: 'c1', dados: candidato },
    { tipo: 'recusa', motivo: 'sem-lugar' },
  ])('aceita $tipo válido', (mensagem) => {
    expect(lerSala(mensagem)).toEqual(mensagem);
  });

  it.each([
    ['null', null],
    ['lista no lugar de objeto', []],
    ['mensagem do navegador', { tipo: 'parar' }],
    ['sala sem visão', { tipo: 'sala' }],
    ['número no apelido de você', { tipo: 'sala', visao: { ...visao, voce: { ...visao.voce, apelido: 1 } } }],
    ['transmissões que não são lista', { tipo: 'sala', visao: { ...visao, transmissoes: {} } }],
    ['transmissão sem desde', { tipo: 'sala', visao: { ...visao, transmissoes: [{ id: 'p1', apelido: 'N' }] } }],
    [
      'transmissão com estado desconhecido',
      { tipo: 'sala', visao: { ...visao, transmissoes: [{ id: 'p1', apelido: 'N', desde: 1, som: false, estado: 'x' }] } },
    ],
    ['plateia sem conexão', { tipo: 'sala', visao: { ...visao, plateia: [{ id: 'p2', apelido: 'L' }] } }],
    ['texto no lugar do número', { tipo: 'cheia', max: '10' }],
    ['sinal sem origem', { tipo: 'sinal', conexao: 'c1', dados: oferta }],
    ['chave que não é texto', { tipo: 'chave', chave: 7 }],
    ['número no motivo', { tipo: 'recusa', motivo: 1 }],
  ])('recusa %s', (_, mensagem) => {
    expect(lerSala(mensagem)).toBeNull();
  });

  it('recusa JSON quebrado', () => {
    expect(lerDaSala('{')).toBeNull();
  });

  it('descarta campo desconhecido', () => {
    const comSobra = { tipo: 'sala', sobra: 1, visao: { ...visao, voce: { ...visao.voce, ip: 'x' } } };
    expect(lerSala(comSobra)).toStrictEqual({ tipo: 'sala', visao });
  });
});

describe('códigos de fechamento', () => {
  it('usa os números combinados', () => {
    expect(FECHAMENTO).toEqual({ invalida: 4000, versaoAntiga: 4001, sumiu: 4002, semLugar: 4009 });
  });
});
