# Needs native-speaker review before public release

Nothing below has been reviewed by a native Marathi speaker or an educator. The wording and the
educational content were written by the engineer. **Do not release publicly until each item is checked.**

## Interface wording (`src/i18n/packs/mr-IN.ts`)

The whole file is a working draft. The strings added for the lesson screens (Milestone 3, C3) are:

| Key | Marathi (draft) | Meaning |
|---|---|---|
| `shell.learn` | शिका | Learn |
| `lessons.title` | चला शिकूया | Let's learn |
| `lessons.choosePlayer` | आधी कोण खेळणार आहे ते निवडा. | First choose who is playing. |
| `lessons.none` | आत्ता कोणताही धडा उपलब्ध नाही. | No lesson is available right now. |
| `lessons.errorTitle` / `errorMessage` | धडे उघडता आले नाहीत / कृपया पुन्हा प्रयत्न करा. | The lessons could not be opened / please try again |
| `lessons.notFound` | हा धडा सापडला नाही. | This lesson could not be found. |
| `lessons.start` / `next` | सुरू करा / पुढे | Start / Next |
| `lessons.playAgain` / `backToLessons` | पुन्हा खेळा / धड्यांकडे परत | Play again / Back to lessons |
| `lessons.pickAnswer` | बरोबर उत्तर निवडा | Pick the right answer |
| `lessons.correct` | बरोबर! शाबास! | Right! Well done! |
| `lessons.tryAgain` | पुन्हा प्रयत्न करा | Try again |
| `lessons.saveFailed` | प्रगती जतन झाली नाही. पुन्हा प्रयत्न करा. | Progress could not be saved |
| `lessons.saving` | जतन करत आहे… | Saving… |
| `lessons.exploreHint` | प्रत्येकावर बोट ठेवा | Touch each one |
| `lessons.welcomeLine` | चला, हे नवीन शिकूया! | Let's learn something new! |
| `lessons.completeTitle` / `completeMessage` | शाबास! / तू हा धडा खूप छान पूर्ण केलास! | Well done! / You did a great job |
| `lessons.earned` / `yourBest` | मिळालेले तारे / तुझे सर्वोत्तम तारे | Stars earned / Your best stars |
| `lessons.option` | पर्याय {n} | Choice {n} (screen-reader label) |
| `lessons.stepOf` | पायरी {current} पैकी {total} | Step x of y (screen-reader label) |
| `a11y.colour` / `a11y.picture` | एक रंग / एक चित्र | A colour / A picture (screen-reader label for a question's colour or picture, which must not give the answer away; added in C4) |

Parent area, lesson status card (added in C4): `settings.lessonsTitle` धडे, `lessonsLoading` धडे तयार होत आहेत…, `lessonsReady` धडे तयार आहेत.,
`lessonsDetail` तपशील: {code}, and the six explanations in `settings.lessonsError.*` (not enough space, damaged file,
file could not be opened, newer app needed, file not valid, unknown). These are written for a parent and need a native-speaker check.

Parent area, Sound screen (added in M4 A2, **new wording, not reviewed**; the screen is hidden until an approved clip exists): `parent.sound` आवाज;
`sound.title` आवाज; `chooseChild` कोणत्या मुलासाठी?; `noChildren` आधी मुलाचं प्रोफाइल जोडा.; `enabled` आवाज / `enabledHelp` बंद केल्यास अॅपमध्ये कोणताही आवाज येणार नाही.;
`narration` निवेदन / `narrationHelp` शब्द आणि सूचना वाचून दाखवतं.; `characters` पात्रांचे आवाज / `charactersHelp` गज्जू शाबासकी आणि प्रोत्साहन देतो.;
`effects` ध्वनी / `effectsHelp` लहान आवाज. (the row is hidden in M4); `autoNarrate` प्रत्येक पायरी वाचून दाखवा / `autoNarrateHelp` पायरी उघडताच आपोआप वाचतं. स्क्रीन रीडर चालू असताना वाचत नाही.;
`autoNarrateNeeds` यासाठी आवाज आणि निवेदन चालू असावं.; `volumeNote` आवाज कमी-जास्त करण्यासाठी फोनची आवाजाची बटणं वापरा.; `saveFailed` सेटिंग जतन झालं नाही. पुन्हा प्रयत्न करा.;
`on`/`off` चालू / बंद; `hearAgain` पुन्हा ऐका. Questions: is "निवेदन" the right word for narration; is "ध्वनी" right for sound effects; is the screen-reader term "स्क्रीन रीडर" understood by parents?

Also check the register: the lesson text addresses the child as "तू" (informal). Is that the right choice?

## Educational content (`content-src/mr-IN/`, `pack.json` review flags)

- **Romanised ids** (`swar.aa`, `vyanjan.tta`, `vyanjan.dnya` ...). `romanisedIds: unreviewed`.
- **Lesson titles** (`स्वर १` ...). `lessonTitles: unreviewed`.
- **Example words** for each letter (अ for अननस, क for कमळ ...), carried over from the earlier app version. Are they the right words for a young child, and is each one a good example of the sound?
- **Lesson grouping.** The vowels (स्वर, 6 / 6 / 3 letters) and the consonants (व्यंजने) follow the rows of the printed alphabet
  chart the owner supplied, one row per lesson (owner's instruction). The other topics (numbers, colours, objects) are still
  about five items per lesson, in order: placeholder curriculum, not a finalised order.
- **ङ and ञ are left out of the lessons (owner's decision).** They do not begin everyday Marathi words (the nasal sound is
  usually written with the anusvara ं, as in गंगा, रंग, अंग), and the chart shows them with no example word. The lessons
  match a letter with a word that begins with it, which these two cannot do. Revisit with an educator if they should be
  taught another way. The owner confirmed ञ has the same reason: it usually appears in the middle of a word, before च or ज (पंच, पंजाब), and is also written with ं. So the first two
  consonant lessons have four letters.
- **An example word that differs from the chart (decided):** for ऐ the app uses **ऐरावत** (Indra's elephant); the printed chart has ऐरण (an anvil). The owner chose ऐरावत. A native speaker or educator may still want to confirm it is a good first word for a young child.
- **Learning goals** (`goalText`) are not written yet. An educator writes them.
- **Colour swatches** (hex values): `swatchColours: proposed`. Colour names are the earlier app's words.
- **Object names** (fruits, vegetables, vehicles, birds, animals): their lessons are hidden until artwork is approved, but the names still need review.
