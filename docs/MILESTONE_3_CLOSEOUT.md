# Milestone 3 (content and lesson engine): close-out report

For the product owner's acceptance. Written at the end of checkpoint C4. Detailed reports: `MILESTONE_3_C0_REPORT.md` to
`MILESTONE_3_C4_REPORT.md`.

## 1. What Milestone 3 delivered

| Checkpoint | Delivered | Status |
|---|---|---|
| C0 | A content database that installs safely on a phone (copy, check, replace; repairs itself after a crash; refuses a newer layout) | Closed after Android runs, including force-close and reopen |
| C1 | The content as authored data (`content-src/`), compiled into a read-only database per language; the lesson engine (8-step flow, flashcard, explore, multiple choice, stars); lesson availability | Closed after two Android runs |
| C2 | Saved lesson progress per child: resume, replay (new attempt, best stars kept), content changes handled by key and hash | Closed after Android runs |
| C3 | The lesson screens: Learn button, lesson list by topic, the player for every step, completion with stars | Implemented; owner device-tested over several builds with layout fixes |
| C4 | Hardening: artwork registry, accessibility pass, edge cases, legacy removal, speed instrument, this close-out | Implemented, awaiting your device steps |

Content today (Marathi): 9 topics, 111 items, 25 lessons, 43 requested illustrations. **14 lessons are available now**
(vowels, consonants, numbers, colours); 11 object lessons stay **hidden** until their artwork is approved.

## 2. What is implemented, tested, device-tested, not verified

| Area | Implemented | Automatically tested | Tested on a phone | Not verified |
|---|---|---|---|---|
| Content database install | yes | 20+ scenarios on real files | yes (Android) | other Android versions |
| Authoring and build | yes | build, drift check, registry check | n/a | |
| Lesson engine | yes | pure unit tests, mutation-checked | through the screens | |
| Progress saving | yes | repository, runner, store, screens | yes (Android) | |
| Lesson screens | yes | 27 screen tests | yes, several builds | the two-word button fix, awaiting your confirmation |
| Accessibility | labels, roles, contrast (enforced), 200% text growth | yes | no | TalkBack, largest text, the star outline glyphs |
| Speed | instrument built | yes | one run on one phone: home 74 ms, Learn 65 ms, lesson 43 ms (all within budget) | two more runs; low-end phone |
| Edge cases | yes | yes | airplane mode and force-close earlier | low storage on a real phone |
| iOS | JavaScript bundle only | | no | **everything native** |
| Low-end Android | | | no | **never tested; no such phone available** |

Automated: typecheck, lint, format clean; 36 suites, 421 tests; production bundle 4,571,235 bytes (Milestone 2: 3,730,971).

## 3. Rules that must keep holding (for the next sessions)

- Content and user data stay in separate databases (one content database per language pack); lint and tests enforce it.
- No emoji in learning content or the interface; object lessons stay hidden until artwork is approved (no read-and-pick substitute);
  no "audio pending" text for children.
- **Only owner-approved artwork may go in the registry** (`docs/content-authoring.md`).
- Do not import the content code from a file the app evaluates at start-up (a test guards the first-screen time).
- Marathi wording and educational content are unreviewed (`docs/review-needed.md`).
- Released migrations are never edited.

## 4. Review checklist (for a native speaker and an educator)

All of it is in `docs/review-needed.md`. In short:

1. **Interface wording** in Marathi (every `lessons.*`, `settings.lessons*`, `a11y.*` string) and the informal "तू" register for a child.
2. **Letters and example words** for the 49 letters, including ऐ→ऐरावत (owner's choice), and the exclusion of ङ and ञ (owner's decision; educator may revisit).
3. **Lesson grouping** (vowels and consonants follow the printed chart; numbers, colours and objects are about five per lesson, placeholder).
4. **Lesson titles** (`स्वर १` and so on) and **romanised ids** (`swar.aa`): unreviewed.
5. **Learning goals** (`goalText`): not written; an educator writes them.
6. **Colour swatch values** (nine hex values): proposed.
7. **Object names** (fruits, vegetables, vehicles, birds, animals).

## 5. Open gaps and risks

- **Speed:** one run on the owner's phone is far inside all three budgets (home 74 ms, Learn 65 ms, lesson 43 ms). Still **no low-end phone** to test on.
- **iOS** has never been built or run natively.
- **Contrast and text size:** buttons, stars and the explored outline were fixed in C4 and the text-size cap raised to 200%; both are tested automatically but **not yet seen on a phone** (stars drawn as two layered glyphs; text growth).
- **The C3 two-word button label** fix is unproven on a phone.
- Unreviewed Marathi everywhere above.
- No artwork exists: 43 illustrations to be created and approved, which also needs characters and art style from M5.

## 6. What comes next (owner-confirmed roadmap)

M4 Audio and narration; M5 Characters, artwork and visual experience (the visual redesign, model sheets, avatars, Home and
navigation; see `docs/VISUAL_DIRECTION.md`); M6 Games, tracing and rewards; M7 Parent dashboard and monetization (with
parent-facing download management); M8 QA, performance and privacy (with offline delivery and installation validation);
M9 Beta and public launch. Marathi curriculum breadth grows alongside M4 to M6; additional language packs are post-launch.
**Each milestone needs its own approval.**

## 7. Acceptance

**Status: NOT accepted. Milestone 3 is implemented and automatically verified, but the owner's device checks are incomplete.**

Verified (repository and CI, checked at the time of writing): last commit `690b8a8`; the Checks workflow passed on `690b8a8` and
on `d52b6d5`; the developer APK built successfully from `d52b6d5` (workflow run `47113331245`).

Device results received so far (OnePlus CPH2573, Android 16, from owner screenshots; see the C4 report section 4b):
speed within budget on one run; the completion screen shows the outlined stars, the darker buttons with full labels and the teal progress bar.

Still pending from the owner: an unearned star; largest text size; TalkBack; airplane mode, force-close and resume; the parent
Lessons card; the welcome "सुरू करा" label; two more cold starts. See `MILESTONE_3_C4_REPORT.md` section 5.

Milestone 3 can be accepted when those pass. **C4 is not closed until they do.** After acceptance a new session starts from `docs/HANDOFF.md`.
