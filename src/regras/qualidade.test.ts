import { describe, expect, it } from 'vitest';
import { lerQualidade, PADRAO, type Qualidade, tetoDe } from './qualidade';

describe('lerQualidade', () => {
  it('vem marcado 1080p, 60 e com som', () => {
    expect(PADRAO).toEqual({ resolucao: '1080p', fps: 60, som: true });
    expect(lerQualidade(null)).toEqual(PADRAO);
  });

  it.each<Qualidade>([
    { resolucao: '720p', fps: 30, som: false },
    { resolucao: '1080p', fps: 60, som: false },
    { resolucao: 'original', fps: 30, som: true },
  ])('lê o que foi salvo: $resolucao $fps', (salvo) => {
    expect(lerQualidade(JSON.stringify(salvo))).toEqual(salvo);
  });

  it.each([
    ['texto vazio', ''],
    ['JSON quebrado', '{'],
    ['null', 'null'],
    ['lista', '[]'],
    ['resolução desconhecida', '{"resolucao":"4k","fps":60,"som":true}'],
    ['fps desconhecido', '{"resolucao":"720p","fps":144,"som":true}'],
    ['fps em texto', '{"resolucao":"720p","fps":"30","som":true}'],
    ['som que não é booleano', '{"resolucao":"720p","fps":30,"som":1}'],
    ['campo faltando', '{"resolucao":"720p","fps":30}'],
  ])('volta ao padrão com %s', (_, salvo) => {
    expect(lerQualidade(salvo)).toEqual(PADRAO);
  });

  it('descarta campo desconhecido', () => {
    expect(lerQualidade('{"resolucao":"720p","fps":30,"som":true,"x":1}')).toStrictEqual({
      resolucao: '720p',
      fps: 30,
      som: true,
    });
  });
});

describe('tetoDe', () => {
  it.each([
    ['720p', 30, 4],
    ['720p', 60, 6],
    ['1080p', 30, 8],
    ['1080p', 60, 12],
    ['original', 30, 12],
    ['original', 60, 12],
  ] as const)('%s a %i: %i Mbps', (resolucao, fps, mbps) => {
    expect(tetoDe({ resolucao, fps })).toBe(mbps * 1_000_000);
  });
});
