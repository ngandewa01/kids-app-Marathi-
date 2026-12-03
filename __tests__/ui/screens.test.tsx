import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { useData } from '../../src/data/store';
import { MAX_PROFILES } from '../../src/domain/profile';
import { useLanguage } from '../../src/i18n';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const { View } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  return {
    useRouter: () => mockRouter,
    useLocalSearchParams: () => mockParams,
    Stack: () => React.createElement(View, { testID: 'parent-stack' }),
  };
});

jest.mock('../../src/data/openUserDatabase', () => ({
  openUserDatabase: () =>
    jest
      .requireActual('../../test-support/testDatabase')
      .migratedDatabase()
      .then((m: { db: unknown }) => m.db),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const ParentLayout = () => require('../../src/app/(parent)/_layout').default;
const ManageProfiles = () => require('../../src/app/(parent)/manage-profiles').default;
const ProfileEdit = () => require('../../src/app/(parent)/profile-edit').default;
const Settings = () => require('../../src/app/(parent)/settings').default;
const ChildShell = () => require('../../src/app/(child)/index').default;
const ChooseChild = () => require('../../src/app/(child)/profiles').default;
/* eslint-enable @typescript-eslint/no-require-imports */

const anu = { nickname: 'Anu', ageMonths: 48, avatarId: 'teal' };

async function removeEverything() {
  const { profiles, removeProfile, changeLanguage } = useData.getState();
  for (const profile of profiles) await removeProfile(profile.id);
  await changeLanguage('en-IN');
}

beforeEach(async () => {
  jest.clearAllMocks();
  mockParams = {};
  await useData.getState().init();
  await removeEverything();
  useLanguage.setState({ language: 'en-IN' });
});

describe('parent area gate', () => {
  async function solveGate() {
    const question = screen.getByText(/^\d+ \+ \d+ = \?$/).props.children as string;
    const [, a, b] = /(\d+) \+ (\d+)/.exec(question)!;
    await fireEvent.press(screen.getByRole('button', { name: String(Number(a) + Number(b)) }));
  }

  test('shows the grown-up check, not the parent screens, until it is passed', async () => {
    const Layout = ParentLayout();
    await render(<Layout />);
    expect(screen.queryByTestId('parent-stack')).toBeNull();
    expect(screen.getByText('A check for grown-ups')).toBeTruthy();
  });

  test('a wrong answer does not unlock; the right answer does', async () => {
    const Layout = ParentLayout();
    await render(<Layout />);
    const question = screen.getByText(/^\d+ \+ \d+ = \?$/).props.children as string;
    const [, a, b] = /(\d+) \+ (\d+)/.exec(question)!;
    const right = Number(a) + Number(b);
    await fireEvent.press(screen.getByRole('button', { name: String(right + 3) }));
    expect(screen.queryByTestId('parent-stack')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: String(right) }));
    expect(screen.getByTestId('parent-stack')).toBeTruthy();
  });

  test('locks again when the app goes to the background', async () => {
    let handler: (state: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (state: string) => void) => {
      handler = fn;
      return { remove: jest.fn() };
    }) as never);
    const Layout = ParentLayout();
    await render(<Layout />);
    await solveGate();
    expect(screen.getByTestId('parent-stack')).toBeTruthy();
    await act(async () => handler('background'));
    expect(screen.queryByTestId('parent-stack')).toBeNull();
    expect(screen.getByText('A check for grown-ups')).toBeTruthy();
  });

  test('cancel leaves the parent area', async () => {
    const Layout = ParentLayout();
    await render(<Layout />);
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});

describe('adding a profile', () => {
  test('saves a nickname, age and avatar, then goes back', async () => {
    const Screen = ProfileEdit();
    await render(<Screen />);
    await fireEvent.changeText(screen.getByLabelText('Nickname'), '  Anu  ');
    await fireEvent.press(screen.getByRole('button', { name: '6' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pink' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(useData.getState().profiles).toMatchObject([{ nickname: 'Anu', ageMonths: 72, avatarId: 'pink' }]);
  });

  test('asks for a nickname and saves nothing when it is empty', async () => {
    const Screen = ProfileEdit();
    await render(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText(/Please enter a nickname/)).toBeTruthy();
    expect(useData.getState().profiles).toEqual([]);
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  test('explains a duplicate nickname', async () => {
    await useData.getState().addProfile(anu);
    const Screen = ProfileEdit();
    await render(<Screen />);
    await fireEvent.changeText(screen.getByLabelText('Nickname'), 'anu');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('A profile with this name already exists.')).toBeTruthy();
    expect(useData.getState().profiles).toHaveLength(1);
  });
});

describe('editing and deleting a profile', () => {
  test('edits an existing profile', async () => {
    const profile = await useData.getState().addProfile(anu);
    mockParams = { id: profile.id };
    const Screen = ProfileEdit();
    await render(<Screen />);
    expect(screen.getByLabelText('Nickname').props.value).toBe('Anu');
    await fireEvent.changeText(screen.getByLabelText('Nickname'), 'Anuja');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    const saved = useData.getState().profiles[0];
    expect(saved.nickname).toBe('Anuja');
    expect(saved.ageMonths).toBe(48);
  });

  test('deleting needs a confirmation that explains the data goes for good', async () => {
    const profile = await useData.getState().addProfile(anu);
    mockParams = { id: profile.id };
    const Screen = ProfileEdit();
    await render(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText(/all of their saved data will be deleted for good/)).toBeTruthy();
    expect(useData.getState().profiles).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(mockRouter.back).toHaveBeenCalled());
    expect(useData.getState().profiles).toEqual([]);
  });

  test('cancelling the confirmation keeps the profile', async () => {
    const profile = await useData.getState().addProfile(anu);
    mockParams = { id: profile.id };
    const Screen = ProfileEdit();
    await render(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    await fireEvent.press(screen.getAllByRole('button', { name: 'Cancel' })[1]);
    expect(screen.queryByText('Yes, delete')).toBeNull();
    expect(useData.getState().profiles).toHaveLength(1);
  });
});

describe('profile list', () => {
  test('lists profiles with their age and marks the selected one', async () => {
    await useData.getState().addProfile(anu);
    await useData.getState().addProfile({ ...anu, nickname: 'Bala', ageMonths: 84 });
    const Screen = ManageProfiles();
    await render(<Screen />);
    expect(screen.getByText('Anu')).toBeTruthy();
    expect(screen.getByText(/4 years · Selected/)).toBeTruthy();
    expect(screen.getByText('Bala')).toBeTruthy();
  });

  test('stops offering Add at the profile limit', async () => {
    for (let i = 0; i < MAX_PROFILES; i += 1)
      await useData.getState().addProfile({ ...anu, nickname: `Child ${i}` });
    const Screen = ManageProfiles();
    await render(<Screen />);
    expect(screen.getByRole('button', { name: 'Add a child' }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(`You can keep up to ${MAX_PROFILES} profiles.`)).toBeTruthy();
  });
});

describe('settings', () => {
  test('changes and saves the language', async () => {
    const Screen = Settings();
    await render(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'मराठी' }));
    await waitFor(() => expect(useData.getState().language).toBe('mr-IN'));
    expect(useLanguage.getState().language).toBe('mr-IN');
  });
});

describe('child screens', () => {
  test('ask for a parent when there are no profiles', async () => {
    const Screen = ChildShell();
    await render(<Screen />);
    expect(screen.getByText('A parent needs to create a profile for the child to get started.')).toBeTruthy();
  });

  test('greet the active child, and let a child pick who is playing', async () => {
    await useData.getState().addProfile(anu);
    const second = await useData.getState().addProfile({ ...anu, nickname: 'Bala' });
    const Shell = ChildShell();
    await render(<Shell />);
    expect(screen.getByText('Hello, Anu!')).toBeTruthy();

    const Choose = ChooseChild();
    await render(<Choose />);
    await fireEvent.press(screen.getByRole('button', { name: 'Bala' }));
    await waitFor(() => expect(useData.getState().activeChildId).toBe(second.id));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
