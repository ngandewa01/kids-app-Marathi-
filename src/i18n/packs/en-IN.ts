import type { Strings } from './mr-IN';

/**
 * English interface text. It exists to prove that a second language works through the same
 * mechanism; the learning content is Marathi only for now. The type forces every key in the
 * Marathi file to be present here.
 */
export const enIN: Strings = {
  app: {
    name: 'Marathi Kids Learning',
  },
  common: {
    back: 'Back',
    retry: 'Try again',
    close: 'Close',
  },
  states: {
    errorTitle: 'Something went wrong',
    errorMessage: 'Please try again.',
    emptyTitle: 'Nothing here yet',
    notFoundTitle: 'We could not find that page',
    notFoundMessage: "Let's go back to the start.",
    goHome: 'Home',
  },
  language: {
    title: 'Language',
    current: 'Current language: {name}',
    noContentYet: 'Lessons in this language are not ready yet.',
  },
  shell: {
    subtitle: 'Learn while you play',
    foundationNote: 'This is the foundation stage. Lessons and games are coming soon.',
    openParent: 'Parent area',
  },
  parent: {
    title: 'Parent area',
    placeholder: 'This area will be built in a later stage.',
  },
  parentGate: {
    title: 'A check for grown-ups',
    question: '{a} + {b} = ?',
    wrong: 'Not quite. Please try again.',
  },
  a11y: {
    stars: '{count} of 3 stars',
  },
};
