/**
 * Requirements R2 and R7: opening the app, Home, the profile screens and the parent area makes NO sound and loads NO
 * audio code. The sound library, the manager and the engine adapter are evaluated only when a sound is first requested.
 */
import { render } from '@testing-library/react-native';

jest.setTimeout(30_000);

const mockLoaded = { expoAudio: false, manager: false, engine: false, catalogue: false, registry: false };

jest.mock('expo-audio', () => {
  mockLoaded.expoAudio = true;
  return { createAudioPlayer: jest.fn(), setAudioModeAsync: jest.fn(), setIsAudioActiveAsync: jest.fn() };
});
jest.mock('../../src/audio/manager', () => {
  mockLoaded.manager = true;
  return jest.requireActual('../../src/audio/manager');
});
jest.mock('../../src/audio/expoEngine', () => {
  mockLoaded.engine = true;
  return jest.requireActual('../../src/audio/expoEngine');
});
jest.mock('../../src/audio/generated/mr-IN', () => {
  mockLoaded.registry = true;
  return jest.requireActual('../../src/audio/generated/mr-IN');
});
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
  Stack: () => null,
  Redirect: () => null,
}));
jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({ openUserDatabase: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
describe('nothing audio is loaded or played at start-up (R2, R7)', () => {
  it('importing every route and layout evaluates no audio module and no sound library', () => {
    require('../../src/app/_layout');
    require('../../src/app/(child)/_layout');
    require('../../src/app/(child)/index');
    require('../../src/app/(child)/profiles');
    require('../../src/app/(parent)/_layout');
    require('../../src/app/(parent)/parent');
    require('../../src/app/(parent)/settings');
    require('../../src/app/(parent)/sound');
    require('../../src/app/(parent)/manage-profiles');
    require('../../src/app/(parent)/profile-edit');
    require('../../src/data/store');
    expect(mockLoaded).toEqual({
      expoAudio: false,
      manager: false,
      engine: false,
      catalogue: false,
      registry: false,
    });
  });

  it('opening Home, the profiles screen and the parent home loads no sound library and creates no manager', async () => {
    const { audioManagerExists } = require('../../src/features/sound/audioRuntime');
    for (const route of ['(child)/index', '(child)/profiles', '(parent)/parent', '(parent)/settings']) {
      const Screen = require(`../../src/app/${route}`).default;
      const view = await render(<Screen />);
      await view.unmount();
    }
    expect(mockLoaded.expoAudio).toBe(false);
    expect(mockLoaded.engine).toBe(false);
    expect(mockLoaded.manager).toBe(false);
    expect(audioManagerExists()).toBe(false);
  });

  it('the parent home checks for approved clips lazily, finds none, and shows no Sound button', async () => {
    const Parent = require('../../src/app/(parent)/parent').default;
    const view = await render(<Parent />);
    expect(view.queryByText('आवाज')).toBeNull();
    expect(view.queryByText('Sound')).toBeNull();
    expect(mockLoaded.expoAudio).toBe(false);
  });

  it('the sound library loads only when a sound is first requested, and then only the first request creates a player', async () => {
    const { getAudioManager, setAudioManagerForTests } = require('../../src/features/sound/audioRuntime');
    const manager = getAudioManager('mr-IN');
    expect(mockLoaded.manager).toBe(true);
    expect(mockLoaded.engine).toBe(true);
    expect(mockLoaded.expoAudio).toBe(true); // required when the engine module is evaluated
    const { createAudioPlayer, setAudioModeAsync } = require('expo-audio');
    expect(createAudioPlayer).not.toHaveBeenCalled(); // but no player and no audio mode until a clip is requested
    expect(setAudioModeAsync).not.toHaveBeenCalled();
    expect(manager.play('mr-IN.narrator.word.numbers.1', { kind: 'narration' })).toBe(false); // no approved clip
    expect(createAudioPlayer).not.toHaveBeenCalled();
    setAudioManagerForTests(null);
  });
});
/* eslint-enable @typescript-eslint/no-require-imports */
