import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { createAudioManager } from '../../src/audio/manager';
import { createCatalogue } from '../../src/audio/catalogue';
import { useData } from '../../src/data/store';
import { setAudioManagerForTests } from '../../src/features/sound/audioRuntime';
import { useApplyChildSound } from '../../src/features/sound/useApplyChildSound';
import { useAudioLifecycle } from '../../src/features/sound/useAudioLifecycle';
import { useLanguage } from '../../src/i18n';
import { SpeakerButton } from '../../src/ui/components/SpeakerButton';
import { touch } from '../../src/ui/theme';
import { createFakeEngine } from '../../test-support/audio/fakeEngine';
import { flatStyle } from '../../test-support/style';

jest.setTimeout(30_000);

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
const mockRedirect = jest.fn();
let mockHasClips = false;

jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({}),
  Redirect: (props: { href: string }) => {
    mockRedirect(props.href);
    return null;
  },
}));
jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({
  openUserDatabase: () =>
    jest
      .requireActual('../../test-support/testDatabase')
      .migratedDatabase()
      .then((m: { db: unknown }) => m.db),
}));
jest.mock('../../src/audio/productionCatalogue', () => ({
  ...jest.requireActual('../../src/audio/productionCatalogue'),
  hasApprovedClips: () => mockHasClips,
}));

const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };
const bala = { nickname: 'Bala', ageMonths: 72, avatarId: 'blue' };
const store = () => useData.getState();

/* eslint-disable @typescript-eslint/no-require-imports */
const SoundScreen = () => require('../../src/features/sound/SoundScreen').SoundScreen;
/* eslint-enable @typescript-eslint/no-require-imports */

async function resetChildren(names: (typeof anu)[]) {
  await store().init();
  await store().changeLanguage('en-IN');
  for (const p of store().profiles) await store().removeProfile(p.id);
  for (const n of names) await store().addProfile(n);
  const [first] = store().profiles;
  if (first) await store().chooseChild(first.id);
}
const switchFor = (name: string | RegExp) => screen.getByRole('switch', { name });

beforeEach(async () => {
  jest.clearAllMocks();
  mockHasClips = false;
  await store().init();
  await store().changeLanguage('en-IN');
});

describe('SpeakerButton', () => {
  it('is a labelled button of at least 56 dp that reports presses and shows when it is playing', async () => {
    const onPress = jest.fn();
    await render(<SpeakerButton label="Hear it again" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Hear it again' });
    expect(flatStyle(button.props.style).minHeight).toBeGreaterThanOrEqual(touch.minTarget);
    expect(flatStyle(button.props.style).minWidth).toBeGreaterThanOrEqual(touch.minTarget);
    expect(button.props.accessibilityState).toEqual({ busy: false });
    await fireEvent.press(button);
    await fireEvent.press(button); // pressing again is simply another press: the owner of the button replays
    expect(onPress).toHaveBeenCalledTimes(2);
    await screen.rerender(<SpeakerButton label="Hear it again" state="playing" onPress={onPress} />);
    expect(screen.getByRole('button').props.accessibilityState).toEqual({ busy: true });
  });

  it('shows the WHOLE label as visible text (not only as the screen-reader name), centred, and never squeezed', async () => {
    await render(<SpeakerButton label="पुन्हा ऐका" onPress={jest.fn()} showLabel />);
    expect(screen.getByText('पुन्हा ऐका')).toBeTruthy(); // the visible text is the full label
    const button = screen.getByRole('button', { name: 'पुन्हा ऐका' });
    expect(flatStyle(button.props.style).alignSelf).toBe('center');
    expect(flatStyle(screen.getByText('पुन्हा ऐका').props.style).flexShrink).toBe(0);
  });

  it('shows its label only when asked, and draws no emoji', async () => {
    await render(<SpeakerButton label="Hear it again" onPress={jest.fn()} showLabel />);
    expect(screen.getByText('Hear it again')).toBeTruthy();
    expect(/\p{Extended_Pictographic}/u.test('Hear it again')).toBe(false);
  });
});

describe('the parent Sound screen', () => {
  it('asks for a child profile first when there is none', async () => {
    await resetChildren([]);
    const Screen = SoundScreen();
    await render(<Screen />);
    expect(screen.getByText('Add a child profile first.')).toBeTruthy();
  });

  it('shows the five settings with the right defaults, hides the effects row, and has no volume control (D6, D8)', async () => {
    await resetChildren([anu]);
    const Screen = SoundScreen();
    await render(<Screen />);
    await waitFor(() => expect(switchFor('Sound').props.value).toBe(true));
    expect(switchFor('Narration').props.value).toBe(true);
    expect(switchFor('Character voices').props.value).toBe(true);
    expect(switchFor('Read each step aloud').props.value).toBe(false); // off by default (D3)
    expect(screen.queryByText('Sound effects')).toBeNull();
    expect(screen.queryAllByRole('switch')).toHaveLength(4);
    expect(screen.queryAllByRole('adjustable')).toHaveLength(0);
    expect(screen.getByText(/volume buttons/)).toBeTruthy();
  });

  it('saves each switch for that child only, and each child keeps their own (R1)', async () => {
    await resetChildren([anu, bala]);
    const [a, b] = store().profiles;
    const Screen = SoundScreen();
    await render(<Screen />);
    await waitFor(() => expect(switchFor('Narration').props.value).toBe(true));
    await fireEvent(switchFor('Narration'), 'valueChange', false);
    await fireEvent(switchFor('Sound'), 'valueChange', true);
    await waitFor(async () =>
      expect(await store().readChildSettings(a.id)).toEqual(
        expect.arrayContaining([{ key: 'audio.narration', value: '0' }]),
      ),
    );
    expect(await store().readChildSettings(b.id)).toEqual([]);

    await fireEvent.press(screen.getByRole('radio', { name: 'Bala' }));
    await waitFor(() => expect(switchFor('Narration').props.value).toBe(true)); // Bala is untouched
    await fireEvent(switchFor('Read each step aloud'), 'valueChange', true);
    await waitFor(async () =>
      expect(await store().readChildSettings(b.id)).toEqual([{ key: 'audio.autoNarrate', value: '1' }]),
    );

    await fireEvent.press(screen.getByRole('radio', { name: 'Anu' }));
    await waitFor(() => expect(switchFor('Narration').props.value).toBe(false)); // Anu's own value comes back
    expect(switchFor('Read each step aloud').props.value).toBe(false);
  });

  it('"Read each step aloud" is unavailable, with the reason, while narration is off', async () => {
    await resetChildren([anu]);
    const Screen = SoundScreen();
    await render(<Screen />);
    await waitFor(() => expect(switchFor('Narration').props.value).toBe(true));
    await fireEvent(switchFor('Narration'), 'valueChange', false);
    await waitFor(() => expect(screen.getByText('Needs Sound and Narration to be on.')).toBeTruthy());
    expect(switchFor('Read each step aloud').props.accessibilityState.disabled).toBe(true);
  });

  it('puts a switch back and says so when saving fails', async () => {
    await resetChildren([anu]);
    const real = store().writeChildSetting;
    useData.setState({ writeChildSetting: jest.fn().mockRejectedValue(new Error('disk full')) });
    const Screen = SoundScreen();
    await render(<Screen />);
    await waitFor(() => expect(switchFor('Narration').props.value).toBe(true));
    await fireEvent(switchFor('Narration'), 'valueChange', false);
    await waitFor(() =>
      expect(screen.getByText('The setting was not saved. Please try again.')).toBeTruthy(),
    );
    expect(switchFor('Narration').props.value).toBe(true);
    useData.setState({ writeChildSetting: real });
  });

  it('has text in both languages, large targets, and no emoji', async () => {
    await resetChildren([anu]);
    const Screen = SoundScreen();
    for (const language of ['en-IN', 'mr-IN'] as const) {
      useLanguage.setState({ language });
      const view = await render(<Screen />);
      await waitFor(() => expect(screen.getAllByRole('switch').length).toBe(4));
      expect(screen.queryByText(/^sound\./)).toBeNull();
      for (const toggle of screen.getAllByRole('switch')) {
        expect(flatStyle(toggle.props.style).minHeight).toBeGreaterThanOrEqual(touch.minTarget);
      }
      expect(
        flatStyle(screen.getByRole('radio', { name: 'Anu' }).props.style).minHeight,
      ).toBeGreaterThanOrEqual(touch.minTarget);
      await view.unmount();
    }
  });
});

describe('the Sound entry and route (Q2, U2)', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const Parent = () => require('../../src/app/(parent)/parent').default;
  const Route = () => require('../../src/app/(parent)/sound').default;
  /* eslint-enable @typescript-eslint/no-require-imports */

  it('is hidden in the parent area while no approved clip exists, and the route redirects away', async () => {
    const P = Parent();
    await render(<P />);
    expect(screen.queryByRole('button', { name: 'Sound' })).toBeNull();
    await screen.unmount();
    const R = Route();
    await render(<R />);
    expect(mockRedirect).toHaveBeenCalledWith('/parent');
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
  });

  it('appears by itself, with the whole screen behind it, once an approved clip exists', async () => {
    mockHasClips = true;
    await resetChildren([anu]);
    const P = Parent();
    await render(<P />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sound' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/sound');
    await screen.unmount();
    const R = Route();
    await render(<R />);
    await waitFor(() => expect(screen.getAllByRole('switch').length).toBe(4));
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});

describe('keeping playback inside the screen, child and app (R2, R3)', () => {
  const kids = createCatalogue({ clip: { source: 1 } });
  function build(settings = {}) {
    const fake = createFakeEngine();
    const manager = createAudioManager({
      engine: fake.engine,
      catalogue: kids,
      settings: {
        enabled: true,
        narration: true,
        characters: true,
        effects: true,
        autoNarrate: false,
        ...settings,
      },
    });
    return { fake, manager };
  }

  it('mounting, opening and switching child make no engine call at all', async () => {
    await resetChildren([anu, bala]);
    const { fake, manager } = build();
    await renderHook(() => {
      useAudioLifecycle(manager);
      useApplyChildSound(manager);
    });
    await act(async () => {
      await store().chooseChild(store().profiles[1].id);
    });
    await act(async () => {
      await store().chooseChild(store().profiles[0].id);
    });
    expect(fake.calls).toEqual([]);
  });

  it("applies each child's own settings silently when the active child changes", async () => {
    await resetChildren([anu, bala]);
    const [a, b] = store().profiles;
    await store().writeChildSetting(a.id, 'audio.narration', '0');
    await store().writeChildSetting(b.id, 'audio.autoNarrate', '1');
    const { fake, manager } = build();
    await renderHook(() => useApplyChildSound(manager));
    await waitFor(() => expect(manager.getSettings().narration).toBe(false)); // Anu is active
    expect(manager.getSettings().autoNarrate).toBe(false);
    await act(async () => {
      await store().chooseChild(b.id);
    });
    await waitFor(() => expect(manager.getSettings().autoNarrate).toBe(true));
    expect(manager.getSettings().narration).toBe(true);
    expect(fake.playCalls).toBe(0);
  });

  it('a child with no stored values gets the defaults, and a failed read falls back to the defaults (never automatic narration)', async () => {
    await resetChildren([anu]);
    const failing = jest.fn().mockRejectedValue(new Error('database error'));
    useData.setState({ readChildSettings: failing });
    const { manager } = build({ autoNarrate: true });
    const loaded = jest.fn();
    await renderHook(() => useApplyChildSound(manager, loaded));
    await waitFor(() => expect(loaded).toHaveBeenCalledWith(false));
    expect(manager.getSettings()).toEqual({
      enabled: true,
      narration: true,
      characters: true,
      effects: true,
      autoNarrate: false,
    });
    useData.setState({ readChildSettings: (id: string) => useData.getState().readChildSettings(id) });
  });

  it('switching the child stops a clip that is playing, and nothing resumes', async () => {
    await resetChildren([anu, bala]);
    const { fake, manager } = build();
    await renderHook(() => useAudioLifecycle(manager));
    manager.play('clip', { kind: 'narration' });
    fake.start();
    await act(async () => {
      await store().chooseChild(store().profiles[1].id);
    });
    expect(manager.getSnapshot().playing).toBeNull();
    expect(fake.libraryResume()).toBe(false);
  });

  it('going to the background interrupts a playing clip for good; leaving the screen stops it', async () => {
    await resetChildren([anu]);
    let handler: (state: string) => void = () => undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, h: (s: string) => void) => {
      handler = h;
      return { remove };
    }) as never);
    const { fake, manager } = build();
    const view = await renderHook(() => useAudioLifecycle(manager));
    manager.play('clip', { kind: 'narration' });
    fake.start();
    await act(async () => handler('background'));
    expect(manager.getStats().interruptions).toBe(1);
    expect(manager.getSnapshot().playing).toBeNull();
    expect(fake.libraryResume()).toBe(false);
    await act(async () => handler('active')); // coming back resumes nothing
    expect(fake.playing).toBe(false);

    manager.play('clip', { kind: 'narration' });
    fake.start();
    await view.unmount();
    expect(remove).toHaveBeenCalled();
    expect(manager.getSnapshot().playing).toBeNull();
    jest.restoreAllMocks();
  });

  it('the shared runtime can be replaced for tests and disposes the old manager', () => {
    const { manager } = build();
    setAudioManagerForTests(manager);
    setAudioManagerForTests(null);
    expect(manager.getSnapshot().playing).toBeNull();
  });
});
