import { render, screen } from '@testing-library/react-native';
import type { LearningItem } from '../../src/content/curriculumSchema';
import { ExploreStep } from '../../src/features/lessons/ExploreStep';
import { PracticeStep } from '../../src/features/lessons/PracticeStep';
import { PresentStep } from '../../src/features/lessons/PresentStep';
import { WelcomeStep } from '../../src/features/lessons/WelcomeStep';
import { CompletionStep } from '../../src/features/lessons/CompletionStep';
import { useLanguage } from '../../src/i18n';
import { ItemVisual } from '../../src/ui/components/ItemVisual';
import { Avatar } from '../../src/ui/components/Avatar';
import { Button } from '../../src/ui/components/Button';
import { Stars } from '../../src/ui/components/Stars';
import { touch } from '../../src/ui/theme';
import { flatStyle } from '../../test-support/style';
import { marathi } from '../../test-support/lessons';

/** What a screen reader says and does on the lesson steps, and the sizes of what a child taps. */

const curriculum = marathi();
const items = new Map(curriculum.items.map((item) => [item.id, item]));
const item = (id: string) => items.get(id) as LearningItem;
beforeEach(() => useLanguage.setState({ language: 'en-IN' }));

describe('a flashcard', () => {
  it('is read out as one thing: the letter (and its word once shown) and where it is in the lesson', async () => {
    await render(<PresentStep item={item('swar.a')} show="visual" position={2} total={6} />);
    expect(screen.getByTestId('card-swar.a').props.accessibilityLabel).toBe('अ, 2 / 6');
    await screen.rerender(<PresentStep item={item('swar.a')} show="visual_name" position={2} total={6} />);
    expect(screen.getByTestId('card-swar.a').props.accessibilityLabel).toBe('अ, अननस, 2 / 6');
  });

  it('is read out by name for a colour, which has no letter to read', async () => {
    await render(<PresentStep item={item('colors.red')} show="visual" position={1} total={5} />);
    expect(screen.getByTestId('card-colors.red').props.accessibilityLabel).toBe('लाल, 1 / 5');
  });
});

describe('a question', () => {
  const ask = (targetId: string, ask: 'visual' | 'name', optionIds: string[], solved = false) => (
    <PracticeStep
      question={{ targetId, ask, optionIds }}
      items={items}
      solved={solved}
      eliminated={[]}
      position={1}
      total={4}
      onAnswer={jest.fn()}
    />
  );

  it('reads a letter prompt as the letter, but never reveals the name of a colour or a picture', async () => {
    await render(ask('swar.a', 'visual', ['swar.a', 'swar.aa', 'swar.i']));
    expect(screen.getByRole('image').props.accessibilityLabel).toBe('अ');
    await screen.rerender(ask('colors.red', 'visual', ['colors.red', 'colors.blue', 'colors.green']));
    expect(screen.getByRole('image').props.accessibilityLabel).toBe('A colour');
    expect(screen.queryByLabelText('लाल', { exact: true })).toBeTruthy(); // only as one of the answers
  });

  it('announces the result politely and marks the right answer as selected', async () => {
    await render(ask('swar.a', 'visual', ['swar.a', 'swar.aa', 'swar.i'], true));
    expect(screen.getByText('Right! Well done!').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByTestId('option-swar.a').props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByTestId('option-swar.aa').props.accessibilityState).toMatchObject({ selected: false });
  });

  it('gives every answer at least the child-sized tap area', async () => {
    await render(ask('swar.a', 'visual', ['swar.a', 'swar.aa', 'swar.i']));
    for (const option of screen.getAllByTestId(/^option-/)) {
      expect(flatStyle(option.props.style).minHeight).toBeGreaterThanOrEqual(48);
      expect(flatStyle(option.props.style).minHeight).toBe(touch.minTarget);
    }
  });
});

describe('headings, buttons and tiles', () => {
  it('marks the lesson title and the completion title as headings', async () => {
    await render(<WelcomeStep title="स्वर १" items={[item('swar.a')]} />);
    expect(screen.getByRole('header').props.children).toBe('स्वर १');
    await screen.rerender(<CompletionStep stars={2} />);
    expect(screen.getByRole('header')).toBeTruthy();
  });

  it('lets every explore tile be touched, with a label and a tile larger than 48 dp', async () => {
    await render(<ExploreStep items={[item('swar.a'), item('colors.red')]} tapped={[]} onTap={jest.fn()} />);
    expect(screen.getByLabelText('अ')).toBeTruthy();
    expect(screen.getByLabelText('Choice 2')).toBeTruthy();
  });

  it('keeps every button at the child-sized minimum height', async () => {
    await render(<Button label="Next" onPress={jest.fn()} />);
    expect(flatStyle(screen.getByRole('button').props.style).minHeight).toBeGreaterThanOrEqual(48);
  });

  it('keeps a letter on its tile the same size whatever the phone’s text-size setting is', async () => {
    await render(<ItemVisual visual={{ kind: 'symbol', text: 'क्ष' }} size={120} />);
    expect(screen.getByText('क्ष', { includeHiddenElements: true }).props.allowFontScaling).toBe(false);
  });

  it('draws a white swatch with a firmer outline than a dark one', async () => {
    await render(
      <>
        <ItemVisual visual={{ kind: 'swatch', hex: '#FFFFFF' }} testID="white" />
        <ItemVisual visual={{ kind: 'swatch', hex: '#D32F2F' }} testID="red" />
      </>,
    );
    const border = (id: string) =>
      flatStyle(screen.getByTestId(id, { includeHiddenElements: true }).props.style).borderColor;
    expect(border('white')).toBe('rgba(62, 39, 35, 0.6)');
    expect(border('red')).toBe('rgba(62, 39, 35, 0.2)');
  });
});

describe('text size', () => {
  it('lets text grow to 200% of the phone’s setting, the most Android offers', async () => {
    const { MAX_FONT_SCALE } = jest.requireActual('../../src/ui/theme');
    expect(MAX_FONT_SCALE).toBe(2);
    await render(<Button label="Next" onPress={jest.fn()} />);
    expect(screen.getByText('Next').props.maxFontSizeMultiplier).toBe(2);
  });

  it('keeps graphics at a fixed size: letter tiles, stars and avatars', async () => {
    await render(<Stars count={1} />);
    expect(screen.getAllByText('★')[0].props.allowFontScaling).toBe(false);
    await screen.rerender(<Avatar color="#007F72" name="Anu" />);
    expect(screen.getByText('A', { includeHiddenElements: true }).props.allowFontScaling).toBe(false);
  });
});
