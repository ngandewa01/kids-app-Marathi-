import { makeAssetId, parseAssetId, productionPath } from '../../scripts/audio/ids';

describe('asset ids: <locale>.<speaker>.<category>.<key>', () => {
  it.each([
    [
      'mr-IN.narrator.word.numbers.1',
      { locale: 'mr-IN', speaker: 'narrator', category: 'word', key: 'numbers.1' },
    ],
    ['mr-IN.narrator.word.swar.a', { locale: 'mr-IN', speaker: 'narrator', category: 'word', key: 'swar.a' }],
    [
      'mr-IN.narrator.title.swar-01',
      { locale: 'mr-IN', speaker: 'narrator', category: 'title', key: 'swar-01' },
    ],
    [
      'mr-IN.gajju.reaction.finish.three-stars',
      { locale: 'mr-IN', speaker: 'gajju', category: 'reaction', key: 'finish.three-stars' },
    ],
    ['zxx.fx.effect.soft-tap', { locale: 'zxx', speaker: 'fx', category: 'effect', key: 'soft-tap' }],
  ])('accepts %s', (id, expected) => {
    expect(parseAssetId(id)).toEqual(expected);
  });

  it.each([
    'narrator.word.numbers.1', // no locale
    'MR-IN.narrator.word.x', // bad locale
    'mr-IN.Narrator.word.x', // upper-case speaker
    'mr-IN.narrator.sound.x', // unknown category
    'mr-IN.narrator.word.', // empty key
    'mr-IN.narrator.word.-x', // key must start with a letter or digit
    'mr-IN/narrator/word/x', // a path is not an id
    'mr-IN.narrator.word.x r2', // no spaces, and no revision in an id
  ])('rejects %s', (id) => {
    expect(parseAssetId(id)).toBeNull();
  });

  it('builds an id and derives the production path from the id and the revision only', () => {
    expect(makeAssetId('mr-IN', 'narrator', 'word', 'swar.a')).toBe('mr-IN.narrator.word.swar.a');
    expect(productionPath('mr-IN.narrator.word.swar.a', 2)).toBe('mr-IN/narrator/word/swar.a.r2.m4a');
    expect(() => productionPath('nonsense', 1)).toThrow();
  });
});
