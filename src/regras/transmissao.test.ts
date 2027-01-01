import { describe, expect, it } from 'vitest';
import { entrar, type Sala, type Vendo } from './sala';
import { assistir, mudarEstado, parar, transmitir, visaoPara } from './transmissao';

// p1, p2, ... entram nessa ordem.
const cheia = (quantas: number): Sala =>
  Array.from({ length: quantas }, (_, i) => i + 1).reduce<Sala>(
    (sala, n) => entrar(sala, { id: `p${n}`, apelido: `Nome p${n}`, aparelho: 'pc', agora: n }).sala,
    [],
  );

const noAr = (sala: Sala, id: string, agora: number): Sala => transmitir(sala, id, { som: false, agora }).sala;
const achar = (sala: Sala, id: string) => sala.find((p) => p.id === id);
const ver = (id: string, conexao = `c-${id}`): Vendo => ({ id, conexao });

describe('transmitir', () => {
  it('põe no ar quem está na sala', () => {
    const { sala, recusa } = transmitir(cheia(2), 'p1', { som: false, agora: 40 });
    expect(recusa).toBeNull();
    expect(achar(sala, 'p1')?.noAr).toEqual({ desde: 40, som: false, estado: 'normal' });
    expect(achar(sala, 'p2')?.noAr).toBeNull();
  });

  it('recusa celular', () => {
    const sala = entrar([], { id: 'c', apelido: 'Cel', aparelho: 'celular', agora: 1 }).sala;
    const resultado = transmitir(sala, 'c', { som: false, agora: 2 });
    expect(resultado.recusa).toBe('celular');
    expect(resultado.sala).toBe(sala);
  });

  it('recusa quem está na fila', () => {
    const sala = cheia(11);
    const resultado = transmitir(sala, 'p11', { som: false, agora: 20 });
    expect(resultado.recusa).toBe('fora-da-sala');
    expect(resultado.sala).toBe(sala);
  });

  it('recusa quem não existe', () => {
    const sala = cheia(1);
    const resultado = transmitir(sala, 'outro', { som: false, agora: 20 });
    expect(resultado.recusa).toBe('fora-da-sala');
    expect(resultado.sala).toBe(sala);
  });

  it('não muda o desde ao repetir', () => {
    const sala = noAr(cheia(2), 'p1', 40);
    expect(noAr(sala, 'p1', 90)).toBe(sala);
  });
});

describe('som', () => {
  it('liga e desliga sem mudar o desde nem o estado', () => {
    const sala = mudarEstado(noAr(cheia(2), 'p1', 40), 'p1', 'espera');
    const com = transmitir(sala, 'p1', { som: true, agora: 90 }).sala;
    expect(achar(com, 'p1')?.noAr).toEqual({ desde: 40, som: true, estado: 'espera' });
    expect(visaoPara(com, 'p2').transmissoes).toMatchObject([{ som: true, estado: 'espera' }]);
    expect(achar(transmitir(com, 'p1', { som: false, agora: 95 }).sala, 'p1')?.noAr?.som).toBe(false);
  });
});

describe('mudarEstado', () => {
  it('muda o estado de quem está no ar, e todos veem', () => {
    const sala = mudarEstado(noAr(cheia(2), 'p1', 10), 'p1', 'parada');
    expect(visaoPara(sala, 'p2').transmissoes).toMatchObject([{ id: 'p1', estado: 'parada' }]);
  });

  it('não muda nada para quem não está no ar, não existe ou repete o estado', () => {
    const sala = noAr(cheia(11), 'p1', 10);
    expect(mudarEstado(sala, 'p2', 'espera')).toBe(sala);
    expect(mudarEstado(sala, 'p11', 'espera')).toBe(sala);
    expect(mudarEstado(sala, 'outro', 'espera')).toBe(sala);
    expect(mudarEstado(sala, 'p1', 'normal')).toBe(sala);
  });

  it('volta a normal ao parar e transmitir de novo', () => {
    const sala = parar(mudarEstado(noAr(cheia(2), 'p1', 10), 'p1', 'espera'), 'p1');
    expect(achar(noAr(sala, 'p1', 50), 'p1')?.noAr?.estado).toBe('normal');
  });
});

describe('parar', () => {
  it('tira do ar e limpa o vendo de todos', () => {
    let sala = noAr(noAr(cheia(3), 'p1', 10), 'p2', 20);
    sala = assistir(sala, 'p3', [ver('p1'), ver('p2')]);
    sala = assistir(sala, 'p2', [ver('p1')]);
    const depois = parar(sala, 'p1');
    expect(achar(depois, 'p1')?.noAr).toBeNull();
    expect(achar(depois, 'p2')?.vendo).toEqual([]);
    expect(achar(depois, 'p3')?.vendo).toEqual([ver('p2')]);
  });

  it('mantém o que a própria pessoa está vendo', () => {
    let sala = noAr(noAr(cheia(2), 'p1', 10), 'p2', 20);
    sala = assistir(sala, 'p1', [ver('p2')]);
    expect(achar(parar(sala, 'p1'), 'p1')?.vendo).toEqual([ver('p2')]);
  });

  it('não muda nada para quem não está no ar', () => {
    const sala = noAr(cheia(2), 'p1', 10);
    expect(parar(sala, 'p2')).toBe(sala);
    expect(parar(sala, 'outro')).toBe(sala);
  });
});

describe('assistir', () => {
  const comCincoNoAr = () => [1, 2, 3, 4, 5].reduce<Sala>((sala, n) => noAr(sala, `p${n}`, 100 + n), cheia(12));

  it('troca a lista inteira', () => {
    const sala = assistir(comCincoNoAr(), 'p6', [ver('p1'), ver('p2')]);
    expect(achar(assistir(sala, 'p6', [ver('p3')]), 'p6')?.vendo).toEqual([ver('p3')]);
  });

  it('descarta a própria pessoa, repetidos e quem não está no ar', () => {
    const sala = assistir(comCincoNoAr(), 'p1', [ver('p1'), ver('p2'), ver('p2', 'outra'), ver('p7'), ver('nada')]);
    expect(achar(sala, 'p1')?.vendo).toEqual([ver('p2')]);
  });

  it('fica com no máximo 4', () => {
    const sala = assistir(comCincoNoAr(), 'p6', ['p7', 'p1', 'p2', 'p3', 'p4', 'p5'].map((id) => ver(id)));
    expect(achar(sala, 'p6')?.vendo).toEqual(['p1', 'p2', 'p3', 'p4'].map((id) => ver(id)));
  });

  it('aceita a lista vazia, de aba escondida', () => {
    const sala = assistir(comCincoNoAr(), 'p6', [ver('p1')]);
    expect(achar(assistir(sala, 'p6', []), 'p6')?.vendo).toEqual([]);
  });

  it('não deixa quem está na fila assistir', () => {
    const sala = comCincoNoAr();
    expect(assistir(sala, 'p11', [ver('p1')])).toBe(sala);
  });

  it('não muda nada quando a lista é a mesma ou a pessoa não existe', () => {
    const sala = assistir(comCincoNoAr(), 'p6', [ver('p1')]);
    expect(assistir(sala, 'p6', [ver('p1')])).toBe(sala);
    expect(assistir(sala, 'outro', [ver('p1')])).toBe(sala);
  });

  it('troca a conexão de uma tentativa nova', () => {
    const sala = assistir(comCincoNoAr(), 'p6', [ver('p1', 'velha')]);
    expect(achar(assistir(sala, 'p6', [ver('p1', 'nova')]), 'p6')?.vendo).toEqual([ver('p1', 'nova')]);
  });
});

describe('visaoPara', () => {
  // p2 no ar antes de p1; p3 vê os dois; p1 vê p2.
  const montada = () => {
    let sala = noAr(noAr(cheia(4), 'p2', 10), 'p1', 20);
    sala = assistir(sala, 'p3', [ver('p1', 'c31'), ver('p2', 'c32')]);
    return assistir(sala, 'p1', [ver('p2', 'c12')]);
  };

  it('mostra a quem assiste as transmissões da mais antiga à mais nova, sem plateia', () => {
    expect(visaoPara(montada(), 'p4')).toEqual({
      voce: { id: 'p4', apelido: 'Nome p4', noAr: false },
      transmissoes: [
        { id: 'p2', apelido: 'Nome p2', desde: 10, som: false, estado: 'normal' },
        { id: 'p1', apelido: 'Nome p1', desde: 20, som: false, estado: 'normal' },
      ],
      plateia: [],
    });
  });

  it('mostra a quem transmite só a própria plateia e as outras transmissões', () => {
    expect(visaoPara(montada(), 'p1')).toEqual({
      voce: { id: 'p1', apelido: 'Nome p1', noAr: true },
      transmissoes: [{ id: 'p2', apelido: 'Nome p2', desde: 10, som: false, estado: 'normal' }],
      plateia: [{ id: 'p3', apelido: 'Nome p3', conexao: 'c31' }],
    });
  });

  it('dá a mesma visão com a sala remontada fora de ordem', () => {
    const sala = montada();
    expect(visaoPara([...sala].reverse(), 'p2')).toEqual(visaoPara(sala, 'p2'));
  });

  it('não mostra a plateia de outro nem a lista de conectados', () => {
    const texto = JSON.stringify(visaoPara(montada(), 'p4'));
    expect(texto).not.toContain('p3');
    expect(texto).not.toContain('c31');
  });

  it('não mostra nada da sala a quem está na fila', () => {
    const sala = noAr(cheia(11), 'p1', 30);
    expect(visaoPara(sala, 'p11')).toEqual({
      voce: { id: 'p11', apelido: 'Nome p11', noAr: false },
      transmissoes: [],
      plateia: [],
    });
  });

  it('não mostra nada da sala a um id que não existe', () => {
    const sala = noAr(cheia(2), 'p1', 30);
    expect(visaoPara(sala, 'outro')).toEqual({
      voce: { id: 'outro', apelido: '', noAr: false },
      transmissoes: [],
      plateia: [],
    });
  });
});
