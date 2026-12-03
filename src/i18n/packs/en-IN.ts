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
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    loading: 'One moment…',
  },
  states: {
    errorTitle: 'Something went wrong',
    errorMessage: 'Please try again.',
    emptyTitle: 'Nothing here yet',
    notFoundTitle: 'We could not find that page',
    notFoundMessage: "Let's go back to the start.",
    goHome: 'Home',
    dataErrorTitle: 'Could not open the saved data',
    dataErrorMessage: 'Please try again. If it keeps happening, close the app and open it again.',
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
    hello: 'Hello, {name}!',
    chooseChild: 'Who is playing?',
    switchChild: 'Choose another child',
    noProfiles: 'A parent needs to create a profile for the child to get started.',
  },
  parent: {
    title: 'Parent area',
    profiles: 'Child profiles',
    settings: 'Settings',
    leave: 'Back to the children’s page',
  },
  profiles: {
    title: 'Child profiles',
    add: 'Add a child',
    edit: 'Edit',
    empty: 'There are no profiles yet.',
    limit: 'You can keep up to {max} profiles.',
    selected: 'Selected',
    ageYears: '{count} years',
    nickname: 'Nickname',
    nicknameHint: 'A first name or nickname only. No surname or other details.',
    age: 'Age (years)',
    avatar: 'Choose an avatar',
    newTitle: 'New profile',
    editTitle: 'Edit profile',
    deleteTitle: 'Delete this profile?',
    deleteWarning:
      'The profile for {name} and all of their saved data will be deleted for good. This cannot be undone.',
    confirmDelete: 'Yes, delete',
    errorNickname: 'Please enter a nickname (up to {max} letters).',
    errorDuplicate: 'A profile with this name already exists.',
    errorLimit: 'No more profiles can be added.',
    errorSave: 'Could not save. Please try again.',
  },
  avatars: {
    orange: 'Orange',
    teal: 'Teal',
    pink: 'Pink',
    blue: 'Blue',
    green: 'Green',
    purple: 'Purple',
    yellow: 'Yellow',
    red: 'Red',
  },
  settings: {
    title: 'Settings',
    storage: 'Information in this app is stored only on this phone.',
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
