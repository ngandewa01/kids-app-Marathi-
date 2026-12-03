import { render, screen } from '@testing-library/react-native';
import type { Visual } from '../../src/content/curriculumSchema';
import { ItemVisual } from '../../src/ui/components/ItemVisual';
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

  it('makes long symbols (such as क्ष or १०) smaller so they fit the tile', async () => {
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'अ' }} size={100} />);
    const single = screen.getByText('अ', all).props.style;
    await screen.unmount();
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'क्ष' }} size={100} />);
    const size = (style: unknown) =>
      ([style].flat(Infinity) as { fontSize?: number }[])
        .map((s) => s?.fontSize)
        .filter(Boolean)
        .pop() as number;
    expect(size(screen.getByText('क्ष', all).props.style)).toBeLessThan(size(single));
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
    expect(screen.getAllByText('★')).toHaveLength(3);
  });
});
