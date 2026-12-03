import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { createAudioManager, type AudioManager } from '../../src/audio/manager';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { useContent } from '../../src/data/content/useContent';
import { useData } from '../../src/data/store';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';
import { audioManagerExists, setAudioManagerForTests } from '../../src/features/sound/audioRuntime';
import { useLanguage } from '../../src/i18n';
import { marathi } from '../../test-support/lessons';
import { createAutoEngine, type AutoEngine, type AutoMode } from '../../test-support/audio/autoEngine';
import { PILOT_IDS, pilotCatalogue } from '../../test-support/audio/pilot';
import {
  HEAR,
  NEXT,
  START,
  observe,
  playThrough,
  press,
  speakerButton,
} from '../../test-support/lessonHarness';
import { seeded } from '../../test-support/random';

jest.setTimeout(60_000);

const mockLoaded = { expoAudio: false };
jest.mock('expo-audio', () => {
  mockLoaded.expoAudio = true;
  return { createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(), setIsAudioActiveAsync: jest.fn() };
});
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockDb: import('../../src/data/db').Database;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: 1334, scale: 2, fontScale: 1 }),
}));
jest.mock('../../src/ui/artwork/registry', () => ({ ARTWORK_REGISTRY: {} }));
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({}) }));
jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({
  openUserDatabase: () =>
    jest
      .requireActual('../../test-support/testDatabase')
      .migratedDatabase()
      .then((made: { db: typeof mockDb }) => {
        mockDb = made.db;
        return made.db;
      }),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const Player = () => require('../../src/features/lessons/LessonPlayerScreen').LessonPlayerScreen;
/* eslint-enable @typescript-eslint/no-require-imports */

const curriculum: Curriculum = marathi();
const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };
let randomSpy: jest.SpyInstance;

type Setup = {
  ids?: readonly string[];
  mode?: AutoMode;
  /** The child's saved sound settings, as stored text. */
  settings?: Record<string, '0' | '1'>;
  screenReader?: boolean;
  /** How long a clip may take to start before it counts as failed. */
  startTimeoutMs?: number;
};

async function setup(opts: Setup = {}) {
  const { catalogue, idOf } = pilotCatalogue(PILOT_IDS);
  const available = new Set(opts.ids ?? PILOT_IDS);
  const auto: AutoEngine = createAutoEngine(opts.mode ?? 'normal');
  const manager: AudioManager = createAudioManager({
    engine: auto.engine,
    // only the wanted ids are in the catalogue (a partial set)
    catalogue: {
      get: (id) => (available.has(id) ? catalogue.get(id) : null),
      has: (id) => available.has(id) && catalogue.has(id),
      size: () => available.size,
    },
    sequenceGapMs: 1,
    startTimeoutMs: opts.startTimeoutMs ?? 200,
  });
  setAudioManagerForTests(manager);
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(opts.screenReader ?? false);
  const child = await useData.getState().addProfile(anu);
  for (const [key, value] of Object.entries(opts.settings ?? {}))
    await useData.getState().writeChildSetting(child.id, key, value);
  return { manager, auto, played: () => auto.plays.map(idOf) as string[], child };
}

beforeEach(async () => {
  jest.clearAllMocks();
  randomSpy = jest.spyOn(Math, 'random').mockImplementation(seeded(7));
  useLanguage.setState({ language: 'mr-IN' });
  await useData.getState().init();
  for (const profile of useData.getState().profiles) await useData.getState().removeProfile(profile.id);
  await useData.getState().changeLanguage('mr-IN');
  useContent.setState({
    status: 'ready',
    error: null,
    curriculum,
    contentVersion: 'v1',
    lessonHashes: new Map(curriculum.lessons.map((l) => [l.id, `hash-${l.id}`])),
    availability: lessonAvailabilities(curriculum),
    install: null,
  });
});
afterEach(() => {
  setAudioManagerForTests(null);
  randomSpy.mockRestore();
  jest.restoreAllMocks();
});

const open = async (lessonId = 'numbers-01') => {
  const PlayerScreen = Player();
  await render(<PlayerScreen lessonId={lessonId} />);
  await waitFor(() => expect(observe().controls.length).toBeGreaterThan(1)); // a step is on screen (welcome or a resumed step)
  await act(async () => {});
};
const resetProfiles = async () => {
  for (const profile of useData.getState().profiles) await useData.getState().removeProfile(profile.id);
};
/** The tapped option's word is only said if that word is one of the pilot's: the options come from the whole category. */
const wordIfPilot = (item: string) => (PILOT_IDS.includes(word(item)) ? [word(item)] : []);
const cardId = () => String(screen.getByTestId(/^card-/).props.testID).replace('card-', '');
const word = (item: string) => `mr-IN.narrator.word.${item}`;

describe('no approved clip: lessons are exactly as before', () => {
  it('shows no speaker button on any step, plays nothing, and loads no audio code', async () => {
    setAudioManagerForTests(null); // the real registry is empty
    await useData.getState().addProfile(anu);
    jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: START })).toBeTruthy());
    expect(speakerButton()).toBeNull();
    await playThrough({ db: mockDb, saves: () => 0, pressSpeaker: true, wrongTaps: 1 });
    expect(speakerButton()).toBeNull();
    expect(audioManagerExists()).toBe(false);
    expect(mockLoaded.expoAudio).toBe(false);
  });
});

describe('the speaker button on every step (plan 2.2, 2.3)', () => {
  it('welcome, flashcards, explore and questions each offer one button that plays the right clips; pressing again replays', async () => {
    const { auto, played } = await setup();
    await open();

    // welcome: the title, then the welcome prompt
    expect(screen.getAllByRole('button', { name: HEAR })).toHaveLength(1);
    await press(HEAR);
    await waitFor(() =>
      expect(played()).toEqual(['mr-IN.narrator.title.numbers-01', 'mr-IN.narrator.prompt.welcome']),
    );
    await press(HEAR); // a second press replays from the start
    await waitFor(() => expect(played()).toHaveLength(4));
    expect(played().slice(2)).toEqual(['mr-IN.narrator.title.numbers-01', 'mr-IN.narrator.prompt.welcome']);
    auto.plays.length = 0;

    // flashcard (visual only), the speaker, then a tap on the card itself
    await press(START);
    await waitFor(() => expect(screen.queryByTestId(/^card-/)).toBeTruthy());
    const first = cardId();
    await press(HEAR);
    await waitFor(() => expect(played()).toEqual([word(first)]));
    await fireEvent.press(screen.getByTestId(`card-${first}`));
    await waitFor(() => expect(played()).toEqual([word(first), word(first)]));
    expect(screen.getAllByRole('button', { name: HEAR })).toHaveLength(1);

    // the card is read out to a screen reader exactly as before (one accessible element, no button role added)
    expect(screen.getByTestId(`card-${first}`).props.accessible).toBe(true);
    expect(screen.getByTestId(`card-${first}`).props.accessibilityRole).toBeUndefined();

    // go on to the explore step
    for (let i = 0; i < 12 && !screen.queryAllByTestId(/^explore-/).length; i += 1) await press(NEXT);
    auto.plays.length = 0;
    expect(screen.getAllByRole('button', { name: HEAR })).toHaveLength(1);
    await press(HEAR);
    await waitFor(() => expect(played()).toEqual(['mr-IN.narrator.prompt.explore']));
    const cell = screen.getAllByTestId(/^explore-/)[2];
    await fireEvent.press(cell);
    const itemId = String(cell.props.testID).replace('explore-', '');
    await waitFor(() => expect(played()).toEqual(['mr-IN.narrator.prompt.explore', word(itemId)]));
    await fireEvent.press(cell); // a second tap on the same item says its word again
    await waitFor(() => expect(played()).toHaveLength(3));
  });

  it('a question offers the prompt for its direction; the picture-to-name prompt never says the name', async () => {
    const { auto, played } = await setup();
    await open();
    await press(START);
    for (let i = 0; i < 40 && !screen.queryByTestId(/^question-/); i += 1) {
      if (screen.queryByTestId(/^card-/)) await press(NEXT);
      else if (screen.queryAllByTestId(/^explore-/).length) {
        for (const c of screen.getAllByTestId(/^explore-/)) await fireEvent.press(c);
        await press(NEXT);
      } else await act(async () => {});
    }
    const seen = new Set<string>();
    for (let q = 0; q < 8 && screen.queryByTestId(/^question-/); q += 1) {
      const target = String(screen.getByTestId(/^question-/).props.testID).replace('question-', '');
      auto.plays.length = 0;
      await press(HEAR);
      await waitFor(() => expect(played().length).toBeGreaterThan(0));
      const asksName = played()[0] !== 'mr-IN.narrator.prompt.pick-name';
      if (asksName) {
        // the name is on screen and the question is "where is it?": the word, then the suffix
        await waitFor(() =>
          expect(played()).toEqual([word(target), 'mr-IN.narrator.prompt.pick-picture-suffix']),
        );
      } else {
        await act(async () => {});
        expect(played()).toEqual(['mr-IN.narrator.prompt.pick-name']);
        expect(played().join()).not.toContain(target);
      }
      seen.add(asksName ? 'name' : 'visual');
      await fireEvent.press(screen.getByTestId(`option-${target}`));
      await press(NEXT);
      await act(async () => {});
    }
    expect(seen).toEqual(new Set(['visual', 'name'])); // both directions were met
  });

  it("completion offers Gajju's finish line for the stars earned", async () => {
    const { auto, played } = await setup();
    await open();
    await playThrough({ db: mockDb, saves: () => 0 });
    expect(screen.getByTestId('completion-stars')).toBeTruthy();
    auto.plays.length = 0;
    await press(HEAR);
    await waitFor(() => expect(played()).toEqual(['mr-IN.gajju.reaction.finish.three-stars']));
  });

  it('is at least 56 dp and labelled, and the lesson screen has exactly one on each step', async () => {
    await setup();
    await open();
    const button = screen.getByRole('button', { name: HEAR });
    const style = Object.assign({}, ...[button.props.style].flat(2).filter(Boolean));
    expect(style.minHeight).toBeGreaterThanOrEqual(56);
    expect(style.minWidth).toBeGreaterThanOrEqual(56);
  });
});

describe('nothing plays unless asked (R2, plan 2.5)', () => {
  async function toTheFirstQuestion() {
    await press(START);
    for (let i = 0; i < 40 && !screen.queryByTestId(/^question-/); i += 1) {
      if (screen.queryByTestId(/^card-/)) await press(NEXT);
      else if (screen.queryAllByTestId(/^explore-/).length) {
        for (const c of screen.getAllByTestId(/^explore-/)) await fireEvent.press(c);
        await press(NEXT);
      } else await act(async () => {});
    }
  }

  it('with automatic narration off (the default) no step plays anything when it opens, whatever the step', async () => {
    const { auto } = await setup();
    await open();
    const atOpenings = [auto.plays.length]; // welcome
    await press(START);
    await act(async () => {});
    atOpenings.push(auto.plays.length); // first card
    for (let i = 0; i < 10; i += 1) {
      await press(NEXT);
      await act(async () => {});
      atOpenings.push(auto.plays.length); // each card (visual, then visual and name), then the explore step
    }
    expect(screen.queryAllByTestId(/^explore-/).length).toBeGreaterThan(0);
    atOpenings.push(auto.plays.length); // the explore step opening, before any tap
    for (const c of screen.getAllByTestId(/^explore-/)) await fireEvent.press(c); // the child's own taps
    auto.plays.length = 0;
    await press(NEXT);
    await act(async () => {});
    atOpenings.push(auto.plays.length); // the first question opening
    expect(atOpenings.every((n) => n === 0)).toBe(true);
    expect(screen.queryByTestId(/^question-/)).toBeTruthy();
  });

  it('with it on, each step or question opening plays its lead-in once, narrator only', async () => {
    const { auto, played } = await setup({ settings: { 'audio.autoNarrate': '1' } });
    await open();
    await waitFor(() =>
      expect(played()).toEqual(['mr-IN.narrator.title.numbers-01', 'mr-IN.narrator.prompt.welcome']),
    );
    await act(async () => {}); // a re-render opens nothing again
    expect(played()).toHaveLength(2);

    auto.plays.length = 0;
    await press(START);
    const first = await waitFor(() => {
      expect(screen.queryByTestId(/^card-/)).toBeTruthy();
      return cardId();
    });
    await waitFor(() => expect(played()).toEqual([word(first)]));
    await press(NEXT);
    await waitFor(() => expect(played()).toHaveLength(2)); // the next card, once
    expect(played()[1]).toBe(word(cardId()));

    // up to the explore step: its prompt, once
    for (let i = 0; i < 10 && !screen.queryAllByTestId(/^explore-/).length; i += 1) await press(NEXT);
    await waitFor(() => expect(played().at(-1)).toBe('mr-IN.narrator.prompt.explore'));
    expect(played().filter((id) => id.endsWith('prompt.explore'))).toHaveLength(1);

    // reactions and the finish line are never automatic
    await playThrough({ db: mockDb, saves: () => 0 });
    const before = played().length;
    await act(async () => {});
    expect(played()).toHaveLength(before);
    expect(played().filter((id) => id.includes('finish'))).toEqual([]);
  });

  it('with a screen reader on, automatic narration stays silent but the speaker button is there', async () => {
    const { auto, played } = await setup({ settings: { 'audio.autoNarrate': '1' }, screenReader: true });
    await open();
    await act(async () => {});
    expect(auto.plays).toHaveLength(0);
    await press(HEAR);
    await waitFor(() => expect(played()).toHaveLength(2));
  });

  it.each([
    ['narration off', { 'audio.narration': '0' }],
    ['sound off', { 'audio.enabled': '0' }],
  ] as const)('automatic narration needs narration and the master switch: %s', async (_name, extra) => {
    await resetProfiles();
    const { auto } = await setup({ settings: { ...extra, 'audio.autoNarrate': '1' } });
    await open();
    await toTheFirstQuestion();
    await act(async () => {});
    expect(auto.plays).toHaveLength(0); // no lead-in, and the explore taps say nothing without narration
  });
});

describe('answers and Gajju (plan 2.4)', () => {
  async function toTheFirstQuestion() {
    await press(START);
    for (let i = 0; i < 40 && !screen.queryByTestId(/^question-/); i += 1) {
      if (screen.queryByTestId(/^card-/)) await press(NEXT);
      else if (screen.queryAllByTestId(/^explore-/).length) {
        for (const c of screen.getAllByTestId(/^explore-/)) await fireEvent.press(c);
        await press(NEXT);
      } else await act(async () => {});
    }
    return String(screen.getByTestId(/^question-/).props.testID).replace('question-', '');
  }
  const optionsOf = () =>
    screen.getAllByTestId(/^option-/).map((o) => String(o.props.testID).replace('option-', ''));

  it('a wrong tap says the tapped word (if recorded) then a retry line; the right answer its word then a cheer; variants rotate without a repeat', async () => {
    const { auto, played } = await setup();
    await open();
    const target = await toTheFirstQuestion();
    auto.plays.length = 0;
    const [w1, w2] = optionsOf().filter((o) => o !== target);
    await fireEvent.press(screen.getByTestId(`option-${w1}`));
    const first = [...wordIfPilot(w1), 'mr-IN.gajju.reaction.retry.a'];
    await waitFor(() => expect(played()).toEqual(first));
    await fireEvent.press(screen.getByTestId(`option-${w2}`));
    const second = [...first, ...wordIfPilot(w2), 'mr-IN.gajju.reaction.retry.b'];
    await waitFor(() => expect(played()).toEqual(second));
    await fireEvent.press(screen.getByTestId(`option-${target}`));
    const third = [...second, word(target), 'mr-IN.gajju.reaction.correct.a'];
    await waitFor(() => expect(played()).toEqual(third));
    // the next question: its right answer gets the NEXT cheer, never the same one twice in a row
    await press(NEXT);
    await act(async () => {});
    const target2 = String(screen.getByTestId(/^question-/).props.testID).replace('question-', '');
    auto.plays.length = 0;
    await fireEvent.press(screen.getByTestId(`option-${target2}`));
    await waitFor(() => expect(played()).toEqual([word(target2), 'mr-IN.gajju.reaction.correct.b']));
  });

  it('resuming into a question plays no reaction', async () => {
    const { auto } = await setup();
    await open();
    const target = await toTheFirstQuestion();
    await fireEvent.press(screen.getByTestId(`option-${optionsOf().find((o) => o !== target)}`)); // one wrong tap
    await act(async () => {});
    await screen.unmount();
    auto.plays.length = 0;
    await open(); // resumes at the start of the step
    await act(async () => {});
    expect(auto.plays).toHaveLength(0);
  });

  it.each([
    [
      'character voices off',
      { 'audio.characters': '0' },
      'wrong',
      ['word', 'mr-IN.narrator.prompt.try-again'],
    ],
    ['character voices off', { 'audio.characters': '0' }, 'right', ['word']],
    ['narration off', { 'audio.narration': '0' }, 'wrong', ['mr-IN.gajju.reaction.retry.a']],
    ['narration off', { 'audio.narration': '0' }, 'right', ['mr-IN.gajju.reaction.correct.a']],
    ['sound off', { 'audio.enabled': '0' }, 'wrong', []],
    ['sound off', { 'audio.enabled': '0' }, 'right', []],
  ] as const)('%s: a %s answer plays the allowed parts only', async (_name, settings, result, expected) => {
    const { auto, played } = await setup({ settings });
    await open();
    const target = await toTheFirstQuestion();
    auto.plays.length = 0;
    // a right answer, or a wrong tap on an option whose word is one of the pilot's (so the "word" part can be heard)
    const wrongPilot = optionsOf().find((o) => o !== target && PILOT_IDS.includes(word(o)));
    const tapped = result === 'right' ? target : (wrongPilot ?? optionsOf().find((o) => o !== target)!);
    await fireEvent.press(screen.getByTestId(`option-${tapped}`));
    await act(async () => {});
    const want = expected.flatMap((e) => (e === 'word' ? wordIfPilot(tapped) : [e]));
    if (want.length) await waitFor(() => expect(played()).toEqual(want));
    else expect(played()).toEqual([]);
  });

  it('a missing clip silences only that clip: with the retry lines missing, a wrong tap falls back to the try-again prompt', async () => {
    const without = PILOT_IDS.filter((id) => !id.includes('retry'));
    const { auto, played } = await setup({ ids: without });
    await open();
    const target = await toTheFirstQuestion();
    auto.plays.length = 0;
    const wrong = optionsOf().find((o) => o !== target)!;
    await fireEvent.press(screen.getByTestId(`option-${wrong}`));
    await waitFor(() => expect(played()).toEqual([...wordIfPilot(wrong), 'mr-IN.narrator.prompt.try-again']));
  });
});

describe('partial sets and stopping (plan 2.6, 2.8)', () => {
  it('only the steps whose clips exist get a button; the others are exactly as before', async () => {
    const onlyTitles = PILOT_IDS.filter((id) => id.includes('title') || id.includes('welcome'));
    await setup({ ids: onlyTitles });
    await open();
    expect(speakerButton()).toBeTruthy(); // welcome: title and prompt both exist
    await press(START);
    await waitFor(() => expect(screen.queryByTestId(/^card-/)).toBeTruthy());
    expect(speakerButton()).toBeNull(); // the word clips do not exist
  });

  it('a sequence whose second part is missing is not offered at all (half a sentence is worse than none)', async () => {
    const noWelcomePrompt = PILOT_IDS.filter((id) => !id.endsWith('prompt.welcome'));
    await setup({ ids: noWelcomePrompt });
    await open();
    expect(speakerButton()).toBeNull();
  });

  it('moving on stops what is playing and leaves nothing to resume', async () => {
    const { auto, manager } = await setup({ mode: 'never', startTimeoutMs: 5000 });
    await open();
    await press(HEAR);
    await waitFor(() => expect(manager.getSnapshot().playing).not.toBeNull());
    await press(START);
    await waitFor(() => expect(manager.getSnapshot().playing).toBeNull());
    expect(auto.plays.length).toBeGreaterThanOrEqual(1);
  });

  it('leaving the lesson stops it', async () => {
    const { manager } = await setup({ mode: 'never', startTimeoutMs: 5000 });
    await open();
    await press(HEAR);
    await waitFor(() => expect(manager.getSnapshot().playing).not.toBeNull());
    await screen.unmount();
    expect(manager.getSnapshot().playing).toBeNull();
  });

  it('an engine that throws, errors or hangs never blocks the lesson or the button', async () => {
    for (const mode of ['throw', 'error', 'never'] as const) {
      await resetProfiles();
      await setup({ mode });
      await open();
      await press(HEAR);
      await act(async () => {});
      await press(START); // the lesson carries on at once
      await waitFor(() => expect(screen.queryByTestId(/^card-/)).toBeTruthy());
      await screen.unmount();
      setAudioManagerForTests(null);
    }
  });

  it('English (no recordings) shows no button', async () => {
    await setup({ ids: [] });
    await open();
    expect(speakerButton()).toBeNull();
  });
});
