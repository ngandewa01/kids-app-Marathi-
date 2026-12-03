import { render, waitFor } from '@testing-library/react-native';
import { DatabaseSync } from 'node:sqlite';
import { createContentDb } from '../../src/data/content/contentDb';
import { openContentDatabase } from '../../src/data/content/openContentDatabase';
import { contentAssetPath } from '../../src/data/content/packNames';
import { useContent } from '../../src/data/content/useContent';
import { useData } from '../../src/data/store';
import { useContentStartup } from '../../src/features/lessons/useContentStartup';

/**
 * These tests render real screens against a real database. The first test in a file also pays for
 * loading all of that, and CI runs files in parallel on a slower machine, so the default 5 seconds
 * is too tight (one first test timed out there while passing locally). Slow here is not a failure.
 */
jest.setTimeout(30_000);

jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({
  openUserDatabase: () =>
    jest
      .requireActual('../../test-support/testDatabase')
      .migratedDatabase()
      .then((made: { db: unknown }) => made.db),
}));

const open = openContentDatabase as jest.Mock;

/** The real generated content database, opened read-only like the phone's connection. */
function committedDb() {
  const raw = new DatabaseSync(contentAssetPath('mr-IN'), { readOnly: true });
  return createContentDb({
    all: async (sql, params) => raw.prepare(sql).all(...params) as Record<string, unknown>[],
    close: async () => raw.close(),
  });
}
const install = {
  status: 'installed' as const,
  meta: { schemaVersion: 1, contentVersion: 'v', language: 'mr-IN' },
};

function Probe({ ready, language }: { ready: boolean; language: string }) {
  useContentStartup(ready, language);
  return null;
}

beforeEach(() => {
  jest.clearAllMocks();
  useContent.setState({
    status: 'idle',
    error: null,
    curriculum: null,
    availability: new Map(),
    install: null,
  });
});

describe('loading the content at start-up', () => {
  it('waits for the saved data to be ready before it does anything', async () => {
    open.mockResolvedValue({ db: committedDb(), install });
    await render(<Probe ready={false} language="mr-IN" />);
    expect(open).not.toHaveBeenCalled();
    expect(useContent.getState().status).toBe('idle');
  });

  it('loads the content in the background once the data is ready', async () => {
    open.mockResolvedValue({ db: committedDb(), install });
    await render(<Probe ready language="mr-IN" />);
    await waitFor(() => expect(useContent.getState().status).toBe('ready'));
    expect(useContent.getState().curriculum?.lessons).toHaveLength(25);
    expect([...useContent.getState().availability.values()].filter((a) => a.available)).toHaveLength(14);
  });

  it('has no lessons for a language without content (not an error), and reloads when the language changes', async () => {
    open.mockResolvedValue({ db: committedDb(), install });
    const view = await render(<Probe ready language="mr-IN" />);
    await waitFor(() => expect(useContent.getState().status).toBe('ready'));
    await view.rerender(<Probe ready language="en-IN" />);
    await waitFor(() => expect(useContent.getState().status).toBe('unavailable'));
    expect(useContent.getState().error).toBeNull();
  });

  it('a failure becomes an error state: it does not throw, and the family’s data is untouched', async () => {
    await useData.getState().init();
    const child = await useData.getState().addProfile({ nickname: 'Anu', ageMonths: 48, avatarId: 'teal' });
    open.mockRejectedValue(new Error('unsupported-schema'));
    await render(<Probe ready language="mr-IN" />);
    await waitFor(() => expect(useContent.getState().status).toBe('error'));
    expect(useContent.getState().error).toBe('unsupported-schema');
    expect(useData.getState().status).toBe('ready');
    expect(useData.getState().profiles.map((p) => p.id)).toContain(child.id);
  });

  it('can be retried after a failure', async () => {
    open.mockRejectedValueOnce(new Error('disk')).mockResolvedValue({ db: committedDb(), install });
    await render(<Probe ready language="mr-IN" />);
    await waitFor(() => expect(useContent.getState().status).toBe('error'));
    await useContent.getState().init('mr-IN');
    expect(useContent.getState().status).toBe('ready');
  });
});
