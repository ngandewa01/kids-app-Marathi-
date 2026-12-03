import { render, screen } from '@testing-library/react-native';
import type { Visual } from '../../src/content/curriculumSchema';
import { ItemVisual, letterCount } from '../../src/ui/components/ItemVisual';
import { Stars } from '../../src/ui/components/Stars';

const EMOJI = /\p{Extended_Pictographic}|️/u;
const flat = (node: unknown) => JSON.stringify(node);
/** The tiles are hidden from screen readers on purpose, so tests must look at hidden elements too. */
const all = { includeHiddenElements: true } as const;

describe('ItemVisual', () => {
  it('draws a symbol (a letter or numeral) as text on a tile', async () => {
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'अ' }} />);
    expect(screen.getByText('अ', all)).toBeTruthy();
  });

  it('draws a colour as a solid swatch with no text', async () => {
    await render(<ItemVisual visual={{ kind: 'swatch', hex: '#D32F2F' }} testID="swatch" />);
    const style = [screen.getByTestId('swatch', all).props.style].flat(Infinity);
    expect(style.some((s: { backgroundColor?: string }) => s?.backgroundColor === '#D32F2F')).toBe(true);
    expect(flat(screen.toJSON())).not.toMatch(/"children":\["[^"]/);
  });

  it('draws the designed placeholder tile for an illustration that is not approved yet: no text, no emoji', async () => {
    const visual: Visual = { kind: 'illustration', assetId: 'img.fruits.mango' };
    await render(<ItemVisual visual={visual} />);
    expect(screen.getByTestId('item-visual-placeholder', all)).toBeTruthy();
    expect(flat(screen.toJSON())).not.toMatch(EMOJI);
    expect(screen.queryByText(/./, all)).toBeNull(); // nothing written on it, so it never gives an answer away
  });

  it('shows approved artwork instead of the placeholder when it is supplied, with no other change', async () => {
    const visual: Visual = { kind: 'illustration', assetId: 'img.fruits.mango' };
    await render(
      <ItemVisual visual={visual} illustration={{ uri: 'https://example.invalid/mango.png' }} testID="art" />,
    );
    expect(screen.queryByTestId('item-visual-placeholder', all)).toBeNull();
    expect(screen.getByTestId('art', all)).toBeTruthy();
  });

  it('draws every single letter at the same size, however many code points it takes: क्ष, ज्ञ, अं and अः match अ', async () => {
    const size = (style: unknown) =>
      ([style].flat(Infinity) as { fontSize?: number }[])
        .map((s) => s?.fontSize)
        .filter(Boolean)
        .pop() as number;
    const sizeOf = async (text: string) => {
      await render(<ItemVisual visual={{ kind: 'symbol', text }} size={100} />);
      const fontSize = size(screen.getByText(text, all).props.style);
      await screen.unmount();
      return fontSize;
    };
    const plain = await sizeOf('अ');
    for (const letter of ['क', 'क्ष', 'ज्ञ', 'अं', 'अः', 'ऋ', 'औ', '१'])
      expect(await sizeOf(letter)).toBe(plain);
  });

  it('makes a two-letter symbol such as १० smaller so it fits the tile', async () => {
    const size = (style: unknown) =>
      ([style].flat(Infinity) as { fontSize?: number }[])
        .map((s) => s?.fontSize)
        .filter(Boolean)
        .pop() as number;
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'अ' }} size={100} />);
    const one = size(screen.getByText('अ', all).props.style);
    await screen.unmount();
    await render(<ItemVisual visual={{ kind: 'symbol', text: '१०' }} size={100} />);
    expect(size(screen.getByText('१०', all).props.style)).toBeLessThan(one);
  });

  it('counts letters the way a reader sees them', () => {
    expect(['अ', 'क', 'क्ष', 'ज्ञ', 'अं', 'अः', 'कि', 'को'].map(letterCount)).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(['१०', 'कम'].map(letterCount)).toEqual([2, 2]);
    expect(letterCount('')).toBe(1);
  });

  it('hides the tile from screen readers: whoever shows it labels it', async () => {
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'अ' }} testID="tile" />);
    expect(screen.getByTestId('tile', all).props.accessibilityElementsHidden).toBe(true);
  });
});

describe('Stars', () => {
  it('draws stars with a plain text glyph, not an emoji', async () => {
    await render(<Stars count={2} />);
    expect(flat(screen.toJSON())).not.toMatch(EMOJI);
    // two earned stars: gold fill and outline each; one unearned: outline only
    expect(screen.getAllByText('★')).toHaveLength(2);
    expect(screen.getAllByText('☆')).toHaveLength(3);
  });

  it('keeps the stars the same size whatever the phone’s text-size setting is, and outlines them', async () => {
    await render(<Stars count={1} size={56} />);
    for (const star of [...screen.getAllByText('★'), ...screen.getAllByText('☆')]) {
      expect(star.props.allowFontScaling).toBe(false);
    }
    const colour = (glyph: string) =>
      Object.assign({}, ...[screen.getAllByText(glyph)[0].props.style].flat(Infinity).filter(Boolean)).color;
    expect(colour('★')).toBe('#FFB300');
    expect(colour('☆')).toBe('#8A5A00');
  });
});
