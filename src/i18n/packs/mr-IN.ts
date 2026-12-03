/**
 * Marathi interface text. This file defines the shape every other language must follow: a missing
 * key in another language is a compile error. Wording is a working draft and needs review by a
 * native speaker. The app name is a working name; the final name is not decided.
 */
export const mrIN = {
  app: {
    name: 'मराठी किड्स लर्निंग',
  },
  common: {
    back: 'मागे',
    retry: 'पुन्हा प्रयत्न करा',
    close: 'बंद करा',
    save: 'जतन करा',
    cancel: 'रद्द करा',
    delete: 'काढून टाका',
    loading: 'थोडं थांबा…',
  },
  states: {
    errorTitle: 'काहीतरी चुकलं',
    errorMessage: 'कृपया पुन्हा प्रयत्न करा.',
    emptyTitle: 'येथे अजून काही नाही',
    notFoundTitle: 'हे पान सापडलं नाही',
    notFoundMessage: 'चला, मुख्य पानावर परत जाऊया.',
    goHome: 'मुख्य पान',
    dataErrorTitle: 'माहिती उघडता आली नाही',
    dataErrorMessage: 'कृपया पुन्हा प्रयत्न करा. प्रश्न राहिला तर फोन बंद करून पुन्हा सुरू करा.',
  },
  language: {
    title: 'भाषा',
    current: 'सध्याची भाषा: {name}',
    noContentYet: 'या भाषेतील धडे अजून तयार नाहीत.',
  },
  shell: {
    subtitle: 'खेळता खेळता शिका',
    learn: 'शिका',
    openParent: 'पालक विभाग',
    hello: 'नमस्कार, {name}!',
    chooseChild: 'कोण खेळणार आहे?',
    switchChild: 'दुसरं मूल निवडा',
    noProfiles: 'सुरू करण्यासाठी पालकांनी मुलाचं प्रोफाइल तयार करावं.',
  },
  /*
   * Lesson screens (Milestone 3, C3). This wording was written by the engineer and has NOT been
   * reviewed by a native speaker. It must be reviewed before public release (see docs/review-needed.md).
   */
  lessons: {
    title: 'चला शिकूया',
    choosePlayer: 'आधी कोण खेळणार आहे ते निवडा.',
    none: 'आत्ता कोणताही धडा उपलब्ध नाही.',
    errorTitle: 'धडे उघडता आले नाहीत',
    errorMessage: 'कृपया पुन्हा प्रयत्न करा.',
    notFound: 'हा धडा सापडला नाही.',
    start: 'सुरू करा',
    next: 'पुढे',
    playAgain: 'पुन्हा खेळा',
    backToLessons: 'धड्यांकडे परत',
    pickAnswer: 'बरोबर उत्तर निवडा',
    correct: 'बरोबर! शाबास!',
    tryAgain: 'पुन्हा प्रयत्न करा',
    saveFailed: 'प्रगती जतन झाली नाही. पुन्हा प्रयत्न करा.',
    saving: 'जतन करत आहे…',
    exploreHint: 'प्रत्येकावर बोट ठेवा',
    welcomeLine: 'चला, हे नवीन शिकूया!',
    completeTitle: 'शाबास!',
    completeMessage: 'तू हा धडा खूप छान पूर्ण केलास!',
    earned: 'मिळालेले तारे',
    yourBest: 'तुझे सर्वोत्तम तारे',
    option: 'पर्याय {n}',
    stepOf: 'पायरी {current} पैकी {total}',
  },
  parent: {
    title: 'पालक विभाग',
    profiles: 'मुलांची प्रोफाइल',
    settings: 'सेटिंग्ज',
    leave: 'मुलांच्या पानावर जा',
  },
  profiles: {
    title: 'मुलांची प्रोफाइल',
    add: 'मूल जोडा',
    edit: 'बदला',
    empty: 'अजून कोणतंही प्रोफाइल नाही.',
    limit: 'जास्तीत जास्त {max} प्रोफाइल ठेवता येतात.',
    selected: 'निवडलेलं',
    ageYears: '{count} वर्षे',
    nickname: 'टोपणनाव',
    nicknameHint: 'फक्त पहिलं नाव किंवा टोपणनाव. आडनाव किंवा इतर माहिती नको.',
    age: 'वय (वर्षे)',
    avatar: 'अवतार निवडा',
    newTitle: 'नवीन प्रोफाइल',
    editTitle: 'प्रोफाइल बदला',
    deleteTitle: 'प्रोफाइल काढायचं?',
    deleteWarning: '{name} यांचं प्रोफाइल आणि त्यांची सर्व माहिती कायमची काढली जाईल. हे परत करता येणार नाही.',
    confirmDelete: 'होय, काढा',
    errorNickname: 'कृपया टोपणनाव लिहा (जास्तीत जास्त {max} अक्षरे).',
    errorDuplicate: 'या नावाचं प्रोफाइल आधीच आहे.',
    errorLimit: 'आणखी प्रोफाइल जोडता येणार नाहीत.',
    errorSave: 'जतन करता आलं नाही. पुन्हा प्रयत्न करा.',
  },
  avatars: {
    orange: 'नारिंगी',
    teal: 'हिरवट निळा',
    pink: 'गुलाबी',
    blue: 'निळा',
    green: 'हिरवा',
    purple: 'जांभळा',
    yellow: 'पिवळा',
    red: 'लाल',
  },
  settings: {
    title: 'सेटिंग्ज',
    storage: 'येथील सर्व माहिती फक्त या फोनवर साठवली जाते.',
  },
  parentGate: {
    title: 'पालकांसाठी तपासणी',
    question: '{a} + {b} = ?',
    wrong: 'चुकीचं उत्तर. पुन्हा प्रयत्न करा.',
  },
  a11y: {
    stars: '३ पैकी {count} तारे',
    colour: 'एक रंग',
    picture: 'एक चित्र',
  },
};

export type Strings = typeof mrIN;
