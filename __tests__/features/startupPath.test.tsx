/**
 * Start-up must not pay for the lessons. The bundler evaluates every module that the route files
 * and the root layout import when the app starts; the content code pulls in a large schema library,
 * so it must only be loaded after the first screen, or when the lesson screens open.
 */
import { render } from '@testing-library/react-native';

/**
 * These tests render real screens against a real database. The first test in a file also pays for
 * loading all of that, and CI runs files in parallel on a slower machine, so the default 5 seconds
 * is too tight (one first test timed out there while passing locally). Slow here is not a failure.
 */
jest.setTimeout(30_000);

let mockSchemaLibraryLoaded = false;

jest.mock('zod', () => {
  mockSchemaLibraryLoaded = true;
  return jest.requireActual('zod');
});
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ lessonId: 'swar-01' }),
  Stack: () => null,
  Redirect: () => null,
}));
jest.mock('../../src/data/content/openContentDatabase', () => ({
  openContentDatabase: jest.fn(),
  openInstalledContent: jest.fn(),
}));
jest.mock('../../src/data/openUserDatabase', () => ({ openUserDatabase: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
describe('the start-up path', () => {
  it('does not load the schema library, the content store or the lesson screens', () => {
    require('../../src/app/_layout');
    require('../../src/app/(child)/_layout');
    require('../../src/app/(child)/index');
    require('../../src/app/(child)/profiles');
    require('../../src/app/(child)/lessons/index');
    require('../../src/app/(child)/lessons/[lessonId]');
    require('../../src/data/store');
    require('../../src/features/lessons/useContentStartup');
    expect(mockSchemaLibraryLoaded).toBe(false);
  });

  it('loads them only when the lesson screens are used', async () => {
    const Lessons = require('../../src/app/(child)/lessons/index').default;
    await render(<Lessons />);
    expect(mockSchemaLibraryLoaded).toBe(true);
  });
});
/* eslint-enable @typescript-eslint/no-require-imports */
