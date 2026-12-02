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
  },
  states: {
    errorTitle: 'काहीतरी चुकलं',
    errorMessage: 'कृपया पुन्हा प्रयत्न करा.',
    emptyTitle: 'येथे अजून काही नाही',
    notFoundTitle: 'हे पान सापडलं नाही',
    notFoundMessage: 'चला, मुख्य पानावर परत जाऊया.',
    goHome: 'मुख्य पान',
  },
  language: {
    title: 'भाषा',
    current: 'सध्याची भाषा: {name}',
    noContentYet: 'या भाषेतील धडे अजून तयार नाहीत.',
  },
  shell: {
    subtitle: 'खेळता खेळता शिका',
    foundationNote: 'हा पाया तयार करण्याचा टप्पा आहे. धडे आणि खेळ लवकरच येतील.',
    openParent: 'पालक विभाग',
  },
  parent: {
    title: 'पालक विभाग',
    placeholder: 'हा विभाग पुढील टप्प्यात तयार होईल.',
  },
  parentGate: {
    title: 'पालकांसाठी तपासणी',
    question: '{a} + {b} = ?',
    wrong: 'चुकीचं उत्तर. पुन्हा प्रयत्न करा.',
  },
  a11y: {
    stars: '३ पैकी {count} तारे',
  },
};

export type Strings = typeof mrIN;
