import { fireEvent, render, screen } from '@testing-library/react-native';
import { useContent } from '../../src/data/content/useContent';
import { useData } from '../../src/data/store';
import { ContentStatusCard } from '../../src/features/lessons/ContentStatusCard';
import { useLanguage } from '../../src/i18n';
import { enIN } from '../../src/i18n/packs/en-IN';
import { mrIN } from '../../src/i18n/packs/mr-IN';

jest.setTimeout(30_000);

jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));

const init = jest.fn(async () => undefined);
beforeEach(() => {
  jest.clearAllMocks();
  useLanguage.setState({ language: 'en-IN' });
  useContent.setState({ status: 'ready', error: null, errorCode: null, init });
});

describe('the parent’s view of the lessons', () => {
  it('says the lessons are ready, or are being prepared', async () => {
    await render(<ContentStatusCard />);
    expect(screen.getByText('The lessons are ready.')).toBeTruthy();
    useContent.setState({ status: 'loading' });
    await screen.rerender(<ContentStatusCard />);
    expect(screen.getByText('Getting the lessons ready…')).toBeTruthy();
  });

  it.each(Object.keys(enIN.settings.lessonsError) as (keyof typeof enIN.settings.lessonsError)[])(
    'explains a %s failure in plain words, with the code for support, and lets the parent try again',
    async (code) => {
      useContent.setState({ status: 'error', error: code, errorCode: code });
      await render(<ContentStatusCard />);
      expect(screen.getByText(enIN.settings.lessonsError[code])).toBeTruthy();
      expect(screen.getByText(`Details: ${code}`)).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
      expect(init).toHaveBeenCalledTimes(1);
      expect(init).toHaveBeenCalledWith(useData.getState().language);
    },
  );

  it('mentions free space when the copy failed, since that is the usual cause', async () => {
    useContent.setState({ status: 'error', error: 'copy-failed', errorCode: 'copy-failed' });
    await render(<ContentStatusCard />);
    expect(screen.getByText(/free space/)).toBeTruthy();
  });

  it('shows nothing for a language that has no lessons yet (the language card says so)', async () => {
    useContent.setState({ status: 'unavailable' });
    await render(<ContentStatusCard />);
    expect(screen.toJSON()).toBeNull();
  });

  it('is available in Marathi for every reason', async () => {
    useLanguage.setState({ language: 'mr-IN' });
    useContent.setState({ status: 'error', error: 'x', errorCode: 'unsupported-schema' });
    await render(<ContentStatusCard />);
    expect(screen.getByText(mrIN.settings.lessonsError['unsupported-schema'])).toBeTruthy();
    expect(Object.keys(mrIN.settings.lessonsError).sort()).toEqual(
      Object.keys(enIN.settings.lessonsError).sort(),
    );
  });
});
