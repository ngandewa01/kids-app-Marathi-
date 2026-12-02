import { loadContent, findCategory } from '../../src/content/load';
import { parseContent } from '../../src/content/schema';

const minimal = {
  schemaVersion: 1,
  language: 'mr-IN',
  regions: ['IN-MH'],
  appName: 'Test',
  ui: { welcome: 'hi' },
  categories: [
    {
      id: 'a',
      title: 'A',
      icon: '🔤',
      items: [
        { id: 'a1', name: 'एक', symbol: '१' },
        { id: 'a2', name: 'दोन', symbol: '२' },
        { id: 'a3', name: 'तीन', symbol: '३' },
      ],
    },
  ],
};

describe('content schema', () => {
  test('the Marathi content file is valid', () => {
    const content = loadContent('mr-IN');
    expect(content.language).toBe('mr-IN');
    expect(content.categories.length).toBeGreaterThanOrEqual(9);
    expect(findCategory(content, 'swar')?.items.length).toBe(15);
    expect(findCategory(content, 'vyanjan')?.items.length).toBe(34);
  });

  test('a minimal valid file passes', () => {
    expect(() => parseContent(minimal)).not.toThrow();
  });

  test('a topic with fewer than 3 items is rejected', () => {
    const bad = {
      ...minimal,
      categories: [{ ...minimal.categories[0], items: minimal.categories[0].items.slice(0, 2) }],
    };
    expect(() => parseContent(bad)).toThrow(/at least 3 items/);
  });

  test('an item with no symbol, emoji, or character is rejected', () => {
    const items = [...minimal.categories[0].items, { id: 'a4', name: 'चार' }];
    expect(() => parseContent({ ...minimal, categories: [{ ...minimal.categories[0], items }] })).toThrow(
      /needs a symbol/,
    );
  });

  test('duplicate item ids are rejected', () => {
    const items = [...minimal.categories[0].items, { id: 'a1', name: 'चार', symbol: '४' }];
    expect(() => parseContent({ ...minimal, categories: [{ ...minimal.categories[0], items }] })).toThrow(
      /duplicate item id/,
    );
  });

  test('a bad language tag is rejected', () => {
    expect(() => parseContent({ ...minimal, language: 'Marathi' })).toThrow(/language must be a tag/);
  });
});
