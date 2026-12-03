import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react-native';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { useContent } from '../../src/data/content/useContent';
import { getLessonProgress } from '../../src/data/repositories/lessonProgress';
import { useData } from '../../src/data/store';
import { lessonAvailabilities } from '../../src/domain/lessonAvailability';
import { useLanguage } from '../../src/i18n';
import { engineFor, marathi, playActivity } from '../../test-support/lessons';

/**
 * These tests render real screens against a real database. The first test in a file also pays for
 * loading all of that, and CI runs files in parallel on a slower machine, so the default 5 seconds
 * is too tight (one first test timed out there while passing locally). Slow here is not a failure.
 */
jest.setTimeout(30_000);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockDb: import('../../src/data/db').Database;
let mockWindowHeight = 1334;
let mockFontScale = 1;

// The phone's window height, which the player uses to size the question tile.
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 360, height: mockWindowHeight, scale: 2, fontScale: mockFontScale }),
}));

// The real registry is empty (no artwork is approved). A test adds fake entries to this object and removes them again.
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
const List = () => require('../../src/features/lessons/LessonListScreen').LessonListScreen;
const Player = () => require('../../src/features/lessons/LessonPlayerScreen').LessonPlayerScreen;
const ChildShell = () => require('../../src/app/(child)/index').default;
/* eslint-enable @typescript-eslint/no-require-imports */

const EMOJI = /\p{Extended_Pictographic}|️/u;
const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };
const curriculum: Curriculum = marathi();

function seedContent(overrides: Partial<ReturnType<typeof useContent.getState>> = {}) {
  useContent.setState({
    status: 'ready',
    error: null,
    curriculum,
    contentVersion: 'v1',
    lessonHashes: new Map(curriculum.lessons.map((l) => [l.id, `hash-${l.id}`])),
    availability: lessonAvailabilities(curriculum),
    install: null,
    ...overrides,
  });
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockFontScale = 1;
  useLanguage.setState({ language: 'en-IN' });
  await useData.getState().init();
  for (const profile of useData.getState().profiles) await useData.getState().removeProfile(profile.id);
  await useData.getState().changeLanguage('en-IN');
  seedContent();
});

const settle = () => waitFor(() => expect(screen.queryByText('Saving…')).toBeNull());
const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));

/** Plays whatever step is on screen, the way a child would, until the lesson is complete. */
async function playToTheEnd({ wrongTaps = 0 }: { wrongTaps?: number } = {}) {
  await press('Start');
  await settle();
  for (let guard = 0; guard < 60; guard += 1) {
    if (screen.queryByText('Well done!')) return;
    if (screen.queryByTestId(/^card-/)) {
      await press('Next');
    } else if (screen.queryAllByTestId(/^explore-/).length > 0) {
      for (const cell of screen.getAllByTestId(/^explore-/)) await fireEvent.press(cell);
      await press('Next');
    } else if (screen.queryByTestId(/^question-/)) {
      const target = screen.getByTestId(/^question-/).props.testID.replace('question-', '');
      const wrong = screen
        .getAllByTestId(/^option-/)
        .map((o) => o.props.testID.replace('option-', ''))
        .filter((id) => id !== target)
        .slice(0, wrongTaps);
      for (const id of wrong) await fireEvent.press(screen.getByTestId(`option-${id}`));
      await fireEvent.press(screen.getByTestId(`option-${target}`));
      await press('Next');
    } else {
      await act(async () => {});
    }
    await settle();
  }
  throw new Error('the lesson did not finish');
}

describe('the Learn button', () => {
  it('replaces the placeholder note and opens the lessons', async () => {
    await useData.getState().addProfile(anu);
    const Shell = ChildShell();
    await render(<Shell />);
    expect(screen.queryByText(/foundation/i)).toBeNull();
    await press('Learn');
    expect(mockRouter.push).toHaveBeenCalledWith('/lessons');
  });

  it('a content failure never stops the child screen or the profiles', async () => {
    seedContent({ status: 'error', error: 'boom', curriculum: null });
    await useData.getState().addProfile(anu);
    const Shell = ChildShell();
    await render(<Shell />);
    expect(screen.getByText('Hello, Anu!')).toBeTruthy();
    expect(useData.getState().status).toBe('ready');
  });
});

describe('the lesson list', () => {
  it('lists only the lessons that are available, open in any order, with none locked or marked', async () => {
    await useData.getState().addProfile(anu);
    const ListScreen = List();
    await render(<ListScreen />);
    const listed = screen.getAllByTestId(/^lesson-/).map((l) => l.props.testID.replace('lesson-', ''));
    expect(listed).toHaveLength(14);
    expect(new Set(listed.map((id) => id.split('-')[0]))).toEqual(
      new Set(['swar', 'vyanjan', 'numbers', 'colors']),
    );
    // hidden entirely: object lessons whose artwork is not ready
    for (const id of ['fruits-01', 'vegetables-01', 'vehicles-01', 'birds-01', 'animals-01']) {
      expect(screen.queryByTestId(`lesson-${id}`)).toBeNull();
    }
    expect(screen.queryByText(/locked|soon|incomplete/i)).toBeNull();
    // every listed lesson can be opened straight away, including the last one
    await fireEvent.press(screen.getByTestId('lesson-colors-02'));
    expect(mockRouter.push).toHaveBeenCalledWith('/lessons/colors-02');
  });

  it('shows the lesson titles and the active child’s best stars', async () => {
    const child = await useData.getState().addProfile(anu);
    const hash = 'hash-swar-01';
    const engine = engineFor('swar-01');
    const session = { childId: child.id, lessonId: 'swar-01', contentHash: hash };
    let { run } = await useData.getState().startLesson(session, engine);
    while (run.status === 'running')
      run = await useData.getState().continueLesson(session, engine, playActivity(engine, run));
    const ListScreen = List();
    await render(<ListScreen />);
    expect(screen.getByText('स्वर १')).toBeTruthy();
    expect(screen.getByLabelText('3 of 3 stars')).toBeTruthy();
    // a screen reader reads the lesson and its stars together; topics are headings
    expect(screen.getByTestId('lesson-swar-01').props.accessibilityLabel).toBe('स्वर १, 3 of 3 stars');
    expect(screen.getAllByRole('header').length).toBeGreaterThan(0);
  });

  it('asks who is playing when no child is chosen, and for a parent when there are no profiles', async () => {
    const ListScreen = List();
    await render(<ListScreen />);
    expect(screen.getByText('A parent needs to create a profile for the child to get started.')).toBeTruthy();
    await screen.unmount();

    await useData.getState().addProfile(anu);
    await useData.getState().chooseChild(null);
    await render(<ListScreen />);
    expect(screen.getByText('First choose who is playing.')).toBeTruthy();
    await press('Who is playing?');
    expect(mockRouter.push).toHaveBeenCalledWith('/profiles');
  });

  it('says so, calmly, while loading, when the language has no lessons, when content failed and when none is open', async () => {
    await useData.getState().addProfile(anu);
    const ListScreen = List();

    seedContent({ status: 'loading' });
    await render(<ListScreen />);
    expect(screen.getByText('One moment…')).toBeTruthy();
    await screen.unmount();

    seedContent({ status: 'unavailable', curriculum: null });
    await render(<ListScreen />);
    expect(screen.getByText('Lessons in this language are not ready yet.')).toBeTruthy();
    await screen.unmount();

    const init = jest.fn();
    seedContent({ status: 'error', error: 'boom', curriculum: null, init });
    await render(<ListScreen />);
    expect(screen.getByText('The lessons could not be opened')).toBeTruthy();
    await press('Try again');
    await screen.unmount();

    seedContent({
      availability: new Map(
        curriculum.lessons.map((l) => [
          l.id,
          { available: false, reason: 'needs-illustrations', missingItemIds: [] },
        ]),
      ),
    });
    await render(<ListScreen />);
    expect(screen.getByText('There are no lessons available right now.')).toBeTruthy();
  });
});

describe('playing a lesson', () => {
  it('goes through every step of the lesson and ends with stars and an encouraging message only', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    expect(await screen.findByText('स्वर १')).toBeTruthy(); // welcome
    await playToTheEnd();

    expect(screen.getByText('Well done!')).toBeTruthy();
    expect(screen.getByText('You did a great job on this lesson!')).toBeTruthy();
    expect(screen.getByLabelText('3 of 3 stars')).toBeTruthy();
    // nothing but stars and a message: no score, no attempts, no rewards
    expect(screen.queryByText(/score|attempt|reward|points|coins/i)).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(EMOJI);
    expect(await getLessonProgress(mockDb, child.id, 'swar-01')).toMatchObject({
      status: 'completed',
      bestStars: 3,
      attempts: 1,
    });
  });

  it('saves after every completed step', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await press('Start');
    await settle();
    expect((await getLessonProgress(mockDb, child.id, 'numbers-01'))?.currentStepKey).toBe('introduction');
    for (let i = 0; i < 5; i += 1) await press('Next');
    await settle();
    expect((await getLessonProgress(mockDb, child.id, 'numbers-01'))?.currentStepKey).toBe('look_listen');
  });

  it('a wrong tap only fades that answer: the child keeps trying and the lesson still finishes', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    await press('Start');
    await settle();
    // go to the first question
    for (let guard = 0; guard < 30 && !screen.queryByTestId(/^question-/); guard += 1) {
      if (screen.queryByTestId(/^card-/)) await press('Next');
      else if (screen.queryAllByTestId(/^explore-/).length) {
        for (const cell of screen.getAllByTestId(/^explore-/)) await fireEvent.press(cell);
        await press('Next');
      }
      await settle();
    }
    const target = screen.getByTestId(/^question-/).props.testID.replace('question-', '');
    const wrong = screen.getAllByTestId(/^option-/).find((o) => o.props.testID !== `option-${target}`)!;
    await fireEvent.press(wrong);
    expect(screen.getByText('Try again')).toBeTruthy();
    expect(wrong.props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId(`option-${target}`));
    expect(screen.getByText('Right! Well done!')).toBeTruthy();
    await playToTheEndFromHere();
    expect(screen.getByText('Well done!')).toBeTruthy();

    async function playToTheEndFromHere() {
      await press('Next');
      await settle();
      for (let guard = 0; guard < 60 && !screen.queryByText('Well done!'); guard += 1) {
        if (screen.queryByTestId(/^card-/)) await press('Next');
        else if (screen.queryByTestId(/^question-/)) {
          const t = screen.getByTestId(/^question-/).props.testID.replace('question-', '');
          await fireEvent.press(screen.getByTestId(`option-${t}`));
          await press('Next');
        } else await act(async () => {});
        await settle();
      }
    }
  });

  it('never advances when saving fails: the finished step stays, with a retry that then works', async () => {
    const child = await useData.getState().addProfile(anu);
    const continueLesson = jest
      .fn()
      .mockRejectedValueOnce(new Error('disk full'))
      .mockImplementation((...args: Parameters<ReturnType<typeof useData.getState>['continueLesson']>) =>
        useData.getState().continueLesson(...args),
      );
    const PlayerScreen = Player();
    await render(
      <PlayerScreen
        lessonId="swar-01"
        actions={{ startLesson: useData.getState().startLesson, continueLesson }}
      />,
    );
    await press('Start');
    await waitFor(() => expect(screen.getByTestId('save-failed')).toBeTruthy());
    expect(screen.getByText('Your progress could not be saved. Please try again.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy(); // still on the welcome step
    expect((await getLessonProgress(mockDb, child.id, 'swar-01'))?.currentStepKey).toBe('welcome');

    await press('Try again');
    await waitFor(() => expect(screen.queryByTestId('save-failed')).toBeNull());
    expect(await screen.findByTestId(/^card-/)).toBeTruthy(); // now on the introduction
    expect((await getLessonProgress(mockDb, child.id, 'swar-01'))?.currentStepKey).toBe('introduction');
  });

  it('does not double-save when a button is pressed twice quickly', async () => {
    await useData.getState().addProfile(anu);
    const continueLesson = jest.fn(
      (...args: Parameters<ReturnType<typeof useData.getState>['continueLesson']>) =>
        useData.getState().continueLesson(...args),
    );
    const PlayerScreen = Player();
    await render(
      <PlayerScreen
        lessonId="swar-01"
        actions={{ startLesson: useData.getState().startLesson, continueLesson }}
      />,
    );
    const start = await screen.findByRole('button', { name: 'Start' });
    await fireEvent.press(start);
    await fireEvent.press(start);
    await settle();
    expect(continueLesson).toHaveBeenCalledTimes(1);
  });
});

describe('the layout of a lesson screen', () => {
  afterEach(() => {
    mockWindowHeight = 1334;
  });

  const inBody = (name: string) => within(screen.getByTestId('player-body')).queryByRole('button', { name });
  const inFooter = (name: string) =>
    within(screen.getByTestId('player-footer')).queryByRole('button', { name });
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

  it('keeps the button that moves the lesson on in a fixed footer, never in the scrolling part', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);

    expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy();
    expect(inFooter('Start')).toBeTruthy();
    expect(inBody('Start')).toBeNull();

    await press('Start');
    await settle();
    expect(inFooter('Next')).toBeTruthy(); // a flashcard
    expect(inBody('Next')).toBeNull();

    for (let i = 0; i < 10; i += 1) await press('Next'); // both card steps
    await settle();
    expect(screen.queryAllByTestId(/^explore-/).length).toBeGreaterThan(0);
    expect(inFooter('Next')?.props.accessibilityState.disabled).toBe(true); // not until every tile was touched
    for (const cell of screen.getAllByTestId(/^explore-/)) await fireEvent.press(cell);
    expect(inFooter('Next')?.props.accessibilityState.disabled).toBe(false);
    await press('Next');
    await settle();

    const target = screen.getByTestId(/^question-/).props.testID.replace('question-', '');
    expect(inFooter('Next')).toBeNull(); // nothing to press until the answer is right
    await fireEvent.press(screen.getByTestId(`option-${target}`));
    expect(inFooter('Next')).toBeTruthy();
    expect(inBody('Next')).toBeNull();
  });

  it('shows the completion buttons in the footer, and centres the stars', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    await playToTheEnd();
    expect(inFooter('Play again')).toBeTruthy();
    expect(inFooter('Back to lessons')).toBeTruthy();
    expect(inBody('Play again')).toBeNull();
    expect(flat(screen.getByTestId('completion-stars').props.style).alignItems).toBe('center');
  });

  it('draws the question tile smaller on a short screen, so the answers fit without scrolling', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    const sizeOfPrompt = async (height: number, lessonId: string) => {
      mockWindowHeight = height;
      await render(<PlayerScreen lessonId={lessonId} />);
      await press('Start');
      await settle();
      for (let guard = 0; guard < 30 && !screen.queryByTestId(/^question-/); guard += 1) {
        if (screen.queryByTestId(/^card-/)) await press('Next');
        else if (screen.queryAllByTestId(/^explore-/).length) {
          for (const cell of screen.getAllByTestId(/^explore-/)) await fireEvent.press(cell);
          await press('Next');
        }
        await settle();
      }
      const tile = screen.getByTestId('prompt-visual', { includeHiddenElements: true });
      const size = flat(tile.props.style).width as number;
      await screen.unmount();
      return size;
    };
    expect(await sizeOfPrompt(1200, 'swar-01')).toBe(190);
    expect(await sizeOfPrompt(600, 'swar-02')).toBe(120);
  });
});

describe('the player logic', () => {
  it('saves a step once even if "next" is called twice before the screen can redraw', async () => {
    await useData.getState().addProfile(anu);
    const continueLesson = jest.fn(
      (...args: Parameters<ReturnType<typeof useData.getState>['continueLesson']>) =>
        useData.getState().continueLesson(...args),
    );
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useLessonPlayer } = require('../../src/features/lessons/useLessonPlayer');
    const { result } = await renderHook(() =>
      useLessonPlayer('swar-01', { startLesson: useData.getState().startLesson, continueLesson }),
    );
    await waitFor(() => expect(result.current.phase).toBe('playing'));
    await act(async () => {
      result.current.next();
      result.current.next();
    });
    await waitFor(() => expect(result.current.saving).toBe(false));
    expect(continueLesson).toHaveBeenCalledTimes(1);
  });
});

describe('resuming and replaying', () => {
  it('resumes an interrupted lesson at the saved step, counting one attempt', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await press('Start');
    await settle();
    for (let i = 0; i < 5; i += 1) await press('Next'); // introduction done
    await settle();
    await screen.unmount(); // the child leaves (or the app is closed) part way

    await render(<PlayerScreen lessonId="numbers-01" />);
    expect(await screen.findByTestId(/^card-/)).toBeTruthy(); // look_listen cards, not the welcome
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
    expect(await getLessonProgress(mockDb, child.id, 'numbers-01')).toMatchObject({
      attempts: 1,
      currentStepKey: 'look_listen',
    });
  });

  it('shows a completed lesson’s result first, and starts a replay (a new attempt) only on request', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    await playToTheEnd();
    await screen.unmount();

    await render(<PlayerScreen lessonId="swar-01" />);
    expect(await screen.findByText('Your best stars')).toBeTruthy();
    expect(screen.getByLabelText('3 of 3 stars')).toBeTruthy();
    expect((await getLessonProgress(mockDb, child.id, 'swar-01'))?.attempts).toBe(1); // opening it did not start an attempt

    await press('Play again');
    expect(await screen.findByRole('button', { name: 'Start' })).toBeTruthy();
    expect(await getLessonProgress(mockDb, child.id, 'swar-01')).toMatchObject({
      attempts: 2,
      bestStars: 3,
      status: 'in_progress',
    });
  });

  it('a worse replay never lowers the best stars shown', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    await playToTheEnd();
    await press('Play again');
    await playToTheEnd({ wrongTaps: 1 });
    expect(screen.getByLabelText('1 of 3 stars')).toBeTruthy(); // this attempt
    expect(await getLessonProgress(mockDb, child.id, 'swar-01')).toMatchObject({ bestStars: 3, attempts: 2 });
  });
});

describe('lessons a child must not reach', () => {
  it('a lesson whose artwork is not ready is not found, even by its address', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="fruits-01" />);
    expect(screen.getByText('This lesson could not be found.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('an unknown lesson is not found', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="no.such.lesson" />);
    expect(screen.getByText('This lesson could not be found.')).toBeTruthy();
  });

  it('asks who is playing instead of starting without a child', async () => {
    await useData.getState().addProfile(anu);
    await useData.getState().chooseChild(null);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    expect(screen.getByText('First choose who is playing.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull();
  });

  it('shows a calm error when the content could not be loaded', async () => {
    await useData.getState().addProfile(anu);
    seedContent({ status: 'error', error: 'boom', curriculum: null });
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    expect(screen.getByText('The lessons could not be opened')).toBeTruthy();
  });
});

describe('the language or the content changing while a lesson is open', () => {
  it('shows a calm message instead of breaking, keeps what was saved, and carries on when the lessons are back', async () => {
    const child = await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await press('Start');
    await settle();
    await press('Next'); // the first card; the step after Start is already saved
    await settle();
    const saved = await getLessonProgress(mockDb, child.id, 'numbers-01');
    expect(saved).toMatchObject({ status: 'in_progress' });

    // the parent switches to a language that has no lessons (or the content is reloading)
    await act(async () => {
      useContent.setState({
        status: 'unavailable',
        curriculum: null,
        availability: new Map(),
        lessonHashes: new Map(),
      });
    });
    expect(screen.getByText('This lesson could not be found.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(await getLessonProgress(mockDb, child.id, 'numbers-01')).toEqual(saved);

    // the lessons come back: the lesson opens again where it was saved
    await act(async () => seedContent());
    await screen.unmount();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Start' })).toBeNull());
    expect(screen.getByTestId(/^card-/)).toBeTruthy(); // back on the saved step, not at the welcome
    expect(await getLessonProgress(mockDb, child.id, 'numbers-01')).toMatchObject({
      currentStepKey: saved?.currentStepKey,
      attempts: 1,
    });
  });

  it('shows the loading state while the lessons are being read again', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="numbers-01" />);
    await press('Start');
    await settle();
    await act(async () => {
      useContent.setState({ status: 'loading' });
    });
    expect(screen.getByText('One moment…')).toBeTruthy();
  });
});

describe('at the largest text size (200%) on a small phone', () => {
  beforeEach(() => {
    mockFontScale = 2;
    mockWindowHeight = 640;
  });
  afterEach(() => {
    mockWindowHeight = 1334;
  });
  const flat = (style: unknown) => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

  it('lists every lesson, with each card stacked so its title keeps the full width', async () => {
    await useData.getState().addProfile(anu);
    const ListScreen = List();
    await render(<ListScreen />);
    const cards = screen.getAllByTestId(/^lesson-/);
    expect(cards).toHaveLength(14);
    for (const card of cards) {
      expect(flat(card.props.style)).toMatchObject({ flexDirection: 'column' });
      expect(flat(card.props.style).height).toBeUndefined(); // free to grow downwards
      expect(flat(card.props.style).minHeight).toBeGreaterThanOrEqual(48);
    }
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    mockFontScale = 1;
    await screen.rerender(<ListScreen />);
    expect(flat(screen.getAllByTestId(/^lesson-/)[0].props.style)).toMatchObject({ flexDirection: 'row' });
  });

  it('keeps the one button that moves on in the fixed footer, and the content in the body, on every step', async () => {
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId="swar-01" />);
    const seen = new Set<string>();
    for (let guard = 0; guard < 60; guard += 1) {
      const footer = screen.getByTestId('player-footer');
      const body = screen.getByTestId('player-body');
      // the action is in the footer, and the footer may scroll if it ever grows beyond half the screen
      const waitingForAnAnswer =
        screen.queryByTestId(/^question-/) && !screen.queryByText('Right! Well done!');
      if (!waitingForAnAnswer) expect(within(footer).getAllByRole('button').length).toBeGreaterThan(0);
      expect(flat(footer.props.style).maxHeight).toBe(320);
      expect(within(body).queryByRole('button', { name: /^(Start|Next|Play again)$/ })).toBeNull();
      if (screen.queryByText('Well done!')) {
        seen.add('completion');
        expect(within(body).getByTestId('completion-stars')).toBeTruthy();
        expect(within(footer).getByRole('button', { name: 'Play again' })).toBeTruthy();
        break;
      }
      if (screen.queryByRole('button', { name: 'Start' })) seen.add('welcome');
      await playOneStep();
      if (screen.queryByTestId(/^card-/)) seen.add('flashcard');
      if (screen.queryByTestId(/^question-/)) seen.add('question');
      if (screen.queryAllByTestId(/^explore-/).length > 0) seen.add('explore');
    }
    expect([...seen].sort()).toEqual(['completion', 'explore', 'flashcard', 'question', 'welcome']);
  });

  /** One child action on whatever step is showing. */
  async function playOneStep() {
    if (screen.queryByRole('button', { name: 'Start' })) {
      await press('Start');
    } else if (screen.queryByTestId(/^card-/)) {
      await press('Next');
    } else if (screen.queryAllByTestId(/^explore-/).length > 0) {
      for (const cell of screen.getAllByTestId(/^explore-/)) await fireEvent.press(cell);
      await press('Next');
    } else if (screen.queryByTestId(/^question-/)) {
      const target = screen.getByTestId(/^question-/).props.testID.replace('question-', '');
      await fireEvent.press(screen.getByTestId(`option-${target}`));
      await press('Next');
    }
    await settle();
  }
});

describe('Marathi', () => {
  it('shows the lesson screens in Marathi when that is the language', async () => {
    await useData.getState().changeLanguage('mr-IN');
    useLanguage.setState({ language: 'mr-IN' });
    await useData.getState().addProfile(anu);
    const ListScreen = List();
    await render(<ListScreen />);
    expect(screen.getByText('चला शिकूया')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(EMOJI);
  });
});

describe('approved artwork', () => {
  const FRUITS = 'fruits-01';
  const registry = (): Record<string, unknown> =>
    jest.requireMock('../../src/ui/artwork/registry').ARTWORK_REGISTRY;
  const fruitIds = curriculum.lessons.find((l) => l.id === FRUITS)?.itemIds ?? [];
  const assetOf = (itemId: string) => {
    const visual = curriculum.items.find((i) => i.id === itemId)?.visual;
    return visual?.kind === 'illustration' ? visual.assetId : '';
  };
  // a copy of the real content in which only the four fruit pictures of lesson fruits-01 are approved
  const approvedFruits: Curriculum = {
    ...curriculum,
    assets: curriculum.assets.map((a) =>
      fruitIds.map(assetOf).includes(a.id) ? { ...a, status: 'approved', file: `${a.id}.png` } : a,
    ),
  };
  const seedApproved = () =>
    seedContent({ curriculum: approvedFruits, availability: lessonAvailabilities(approvedFruits) });
  afterEach(() => {
    for (const key of Object.keys(registry())) delete registry()[key];
  });

  it('opens the object lesson and draws the registered pictures, with no placeholder tile', async () => {
    for (const id of fruitIds)
      registry()[assetOf(id)] = { uri: `https://example.invalid/${assetOf(id)}.png` };
    seedApproved();
    await useData.getState().addProfile(anu);
    const ListScreen = List();
    await render(<ListScreen />);
    expect(screen.getByTestId(`lesson-${FRUITS}`)).toBeTruthy();
    expect(screen.queryByTestId('lesson-fruits-02')).toBeNull(); // its pictures are still missing
    await screen.unmount();

    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId={FRUITS} />);
    await press('Start');
    await settle();
    expect(screen.queryByTestId('item-visual-placeholder', { includeHiddenElements: true })).toBeNull();
    const sources = screen
      .getAllByTestId('item-visual-image', { includeHiddenElements: true })
      .map((image) => (image.props.source as { uri: string }).uri);
    expect(sources.length).toBeGreaterThan(0);
    expect(sources.every((uri) => uri.startsWith('https://example.invalid/img.fruits.'))).toBe(true);
  });

  it('shows the placeholder, not a broken picture, for an approved asset that is not registered', async () => {
    seedApproved(); // approved in the content, nothing in the registry (the build refuses this; this is the safety net)
    await useData.getState().addProfile(anu);
    const PlayerScreen = Player();
    await render(<PlayerScreen lessonId={FRUITS} />);
    await press('Start');
    await settle();
    expect(
      screen.getAllByTestId('item-visual-placeholder', { includeHiddenElements: true }).length,
    ).toBeGreaterThan(0);
    expect(screen.queryAllByTestId('item-visual-image', { includeHiddenElements: true })).toHaveLength(0);
  });
});
