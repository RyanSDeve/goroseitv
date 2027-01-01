import { describe, expect, it } from 'vitest';
import { limparApelido, passouDoLimite } from './apelido';

const familia = '👨\u200D👩\u200D👧';

describe('limparApelido', () => {
  it.each(['LEOAAAAAAAAAAAO', 'xX_NinaGamer_Xx', 'Jô', '🎮🔥 Téo 🌽'])('mantém o apelido comum %s', (apelido) => {
    expect(limparApelido(apelido)).toBe(apelido);
  });

  it('junta a letra e o acento em NFC', () => {
    expect(limparApelido('Jo\u0302')).toBe('J\u00F4');
  });

  it('aceita 20 letras W', () => {
    expect(limparApelido('W'.repeat(20))).toBe('W'.repeat(20));
  });

  it('corta 21 letras W em 20', () => {
    expect(limparApelido('W'.repeat(21))).toBe('W'.repeat(20));
  });

  it('não deixa espaço no fim depois do corte', () => {
    expect(limparApelido(`${'W'.repeat(19)} W`)).toBe('W'.repeat(19));
  });

  it('conta a família de emojis como 1', () => {
    expect(limparApelido(`${'W'.repeat(19)}${familia}W`)).toBe(`${'W'.repeat(19)}${familia}`);
  });

  it('mantém o emoji composto com tom de pele ou seletor antes do U+200D', () => {
    const programadora = '👩\u{1F3FD}\u200D💻';
    const bandeiraArcoIris = '🏳\uFE0F\u200D🌈';
    expect(limparApelido(programadora + bandeiraArcoIris)).toBe(programadora + bandeiraArcoIris);
  });

  it('mantém a bandeira do Brasil', () => {
    expect(limparApelido('🇧🇷')).toBe('🇧🇷');
  });

  it('mantém a tecla 1️⃣', () => {
    expect(limparApelido('1\uFE0F\u20E3')).toBe('1\uFE0F\u20E3');
  });

  it('mantém nome em árabe', () => {
    expect(limparApelido('مُحَمَّد')).toBe('مُحَمَّد'.normalize('NFC'));
  });

  it('mantém nome em tailandês', () => {
    expect(limparApelido('ผู้ใหญ่ใจดี')).toBe('ผู้ใหญ่ใจดี');
  });

  it('deixa no máximo 2 acentos empilhados (zalgo)', () => {
    expect(limparApelido('Z\u0351\u0357\u0310\u0352\u0351a')).toBe('Z\u0351\u0357a');
  });

  it('devolve null para só espaços', () => {
    expect(limparApelido('  \u00A0\u3000 ')).toBeNull();
  });

  it('devolve null para só invisíveis', () => {
    expect(limparApelido('\u200B\u200D\uFEFF\u00AD\u3164\u115F\u1160\uFFA0\u2800')).toBeNull();
  });

  it('devolve null para só marcas soltas, que não se veem sozinhas', () => {
    expect(limparApelido('\uFE0F \u034F')).toBeNull();
  });

  it('tira o U+202E, que inverte o texto', () => {
    expect(limparApelido('ab\u202Ecd')).toBe('abcd');
  });

  it('tira controles, quebras de linha e surrogate solto', () => {
    expect(limparApelido('a\u0000b\nc\r\td\u2028e\u2029f\u0085g\uD800h')).toBe('abcdefgh');
  });

  it('tira o U+200D que não está entre dois emojis', () => {
    expect(limparApelido('a\u200Db 🎮\u200Dc d\u200D🎮')).toBe('ab 🎮c d🎮');
  });

  it('junta os espaços e apara', () => {
    expect(limparApelido('  Zé \u00A0  do   Pulo  ')).toBe('Zé do Pulo');
  });

  it('mantém <img onerror> como texto', () => {
    expect(limparApelido('<img onerror>')).toBe('<img onerror>');
  });

  it('descarta um grafema de 5 mil caracteres ligados por U+200D, sem parti-lo', () => {
    const gigante = Array<string>(2500).fill('👨').join('\u200D');
    expect(limparApelido(gigante)).toBeNull();
    expect(limparApelido(`ab${gigante}`)).toBe('ab');
  });

  it('para em 256 unidades UTF-16 sem partir grafema', () => {
    const grande = Array<string>(10).fill('👨').join('\u200D'); // 29 unidades, 1 grafema
    expect(limparApelido(grande.repeat(20))).toBe(grande.repeat(8));
  });
});

describe('passouDoLimite', () => {
  it('só acusa o que o limite cortaria', () => {
    expect(passouDoLimite('a'.repeat(20))).toBe(false);
    expect(passouDoLimite('a'.repeat(21))).toBe(true);
    expect(passouDoLimite('🎮'.repeat(20))).toBe(false);
    expect(passouDoLimite('🎮'.repeat(21))).toBe(true);
    // Espaço nas pontas e caractere invisível não contam.
    expect(passouDoLimite(`  ${'a'.repeat(20)} \u200B `)).toBe(false);
  });
});
