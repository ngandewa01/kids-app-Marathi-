# Decision log

Status words: **approved** (stated by the product owner), **default** (the platform's own setting,
left unchanged), **unconfirmed** (not approved; do not assume), **open** (not yet discussed).

## Approved

| # | Decision | Notes |
|---|---|---|
| A1 | Reuse the existing Expo project, and its useful business logic, tests and components | The current UI and the temporary spike code are not retained as they are |
| A2 | Start with **one application supporting multiple language packs** | Separate per-language apps are not part of this stage |
| A3 | Database: **hand-written SQL with a migration runner**; no ORM for now | Applies from Milestone 2 |
| A4 | Localization: **typed language files and a simple layer**; no `i18next` for now | Built in Milestone 1 |
| A5 | **Rive stays optional.** Placeholders and lightweight animation first | Final character rendering waits for approved artwork |
| A6 | Roadmap and architecture in `docs/IMPLEMENTATION_PLAN.md` | Milestones 0 and 1 accepted; each later milestone needs its own approval |
| A7 | Milestone 2 builds **only `user.db`**; `content.db` waits for the curriculum and lesson-engine milestone | |
| A8 | **Several independent child profiles under one family profile** | One `family` row, many `child_profiles` |
| A9 | A profile keeps **only** a nickname or first name, age information and an avatar choice | No surname, birth date, photo or contact details |
| A10 | Languages: Marathi and English preferences now, **more can be added later** | Language is a validated tag, not a database constraint |
| A11 | Profile deletion is **transactional** and removes all of the child's data | Guarded by a test |
| A12 | Profile management and parent settings are **behind the parental gate** | |
| A13 | Age is **flexible**: stored in months with the date entered | Finer bands can come later without changing stored data |
| A14 | **No** cloud sync, sign-in, analytics, ads or subscriptions | Not in Milestone 2 |

## Defaults, unchanged

| Item | Value | Why |
|---|---|---|
| Android minimum | Android 7.0 (API 24) | Expo SDK 58 / React Native 0.88 default. Raising it is possible but removes older budget phones |
| iOS minimum | iOS 16.4 | The lowest the Expo SDK 58 native modules support |

No platform configuration was changed. A different minimum would add `expo-build-properties`.

## Unconfirmed: do not assume

- Separate language-specific apps (and any build "variants" for them).
- Who owns the Expo, Google Play and Apple Developer accounts.
- The app's final name, icon and bundle identifiers. `com.kidslearning.marathi` and the working
  title are **placeholders**.

## Choices made by the engineer in Milestone 2 (change on request)

| Choice | Value | Why |
|---|---|---|
| Maximum profiles | 6 | A family size limit; one constant (`MAX_PROFILES`) |
| Nickname | 1 to 20 letters, no control characters, unique ignoring capitals | Keeps lists readable; avoids two identical profiles |
| Age picker | Whole years 2 to 8; stored as months (accepts 1 to 11 years) | Matches the target audience; the schema is wider on purpose |
| Avatars | 8 colours with the child's first letter | Placeholder until approved artwork |
| Language setting | Moved from the home screen into the parent **Settings** | It is a family setting, and the parent area is gated |
| Gate behaviour | One check per visit; locks when the app goes to the background | |
| Active child | The first profile created is selected; deleting the selected child leaves none selected | Children choose who is playing on the child side |

## Open (see the plan for the full list)

Animation approach (Rive, Lottie or images); narrator and character voices; curriculum scope and
lesson counts; free versus premium and pricing; game order; reward items; hosting for downloadable
packs; crash reporting; privacy policy and legal review; definition of "learning time" and data
retention. (Child profile fields were settled in Milestone 2: nickname, age in months, avatar.)

## Milestone 0

Not closed. See `docs/MILESTONE_0_REPORT.md` for what is implemented, what was tested on a device,
and what is unverified.

## Third-party assets and credits

| Asset | Author | License | Use |
|---|---|---|---|
| `assets/spikes/sobo.riv` ("Sobo", Rive Community) | Patgrivet | CC BY | Milestone 0 developer test only. Not part of the product. Credit the author and link the license if it is ever shipped; note any changes. Source link not yet recorded. |

## Milestone 0 acceptance

Accepted by the product owner on 2026-12-03 after a second run on one Android phone. Known gaps:
no low-end phone test, iOS not run natively, Rive limited to a rendering check. Rive stays optional.

## Milestone 2 acceptance

Accepted by the product owner on 2026-12-03 after testing on a phone ("everything is good"). Known
gaps remain as listed in the Milestone 2 report: no low-end phone, iOS not run natively, interface
wording not yet reviewed by a native speaker, no compliance review.

## Milestone 3 decisions (approved by the product owner)

| # | Decision | Notes |
|---|---|---|
| A15 | Eight-step, template-driven lesson flow: welcome, introduction, look and listen, explore, guided practice, independent practice, review, completion | Short lessons skip unnecessary steps; flow lives in content, not in screens |
| A16 | No emoji as learning-item visuals; `ItemVisual` uses a designed placeholder tile | Lessons that genuinely need illustrations are marked unavailable until art is approved. Read-and-pick is **not** a substitute for picture recognition. Letter and number lessons use symbol tiles |
| A17 | Separate read-only content database, one per language pack (`content.mr-IN.db`) | Holds curriculum, lessons, flows, activities, asset and audio references. `user.db` keeps profiles, settings and progress; the two are never mixed. Parent-facing download management is M7; delivery, installation and recovery validation are M8 |
| A18 | Generated content database is committed, with a CI drift check; `tsx` dev dependency approved | |
| A19 | Lesson grouping (about 5 items) is placeholder data, configurable | Not a finalized curriculum |
| A20 | M3 is visually complete and silent: no "audio pending" or development-status text shown to children | Narration and pronunciation arrive in M4 |
| A21 | Only activities playable without audio are built in M3; the registry stays extensible | No unused activity types |
| A22 | C0 verification spike first; each later checkpoint needs approval | C0 results: `docs/MILESTONE_3_C0_REPORT.md` |

## Milestone 3, C1: choices made by the engineer (change on request)

| Choice | Value | Why |
|---|---|---|
| Item and category ids | Semantic slugs (`swar.a`, `fruits.mango`); lesson ids opaque (`swar-01`) | Stable, readable, not position-based. Romanisations are unreviewed |
| Lesson grouping | About five items per lesson, in the old order: 25 lessons | Placeholder curriculum data, configurable |
| Lesson titles | Category title plus a Devanagari numeral | Avoids inventing Marathi copy. Unreviewed |
| Colour swatches | Nine proposed hex values (see the C1 report) | Option A approved; values await review |
| Content version | SHA-256 of the source; per-lesson SHA-256 | Nothing to bump by hand |
| Stars | First-try answers in practice steps only; review not scored | Reuses the existing thresholds |
| Explore step | Done when every item was tapped once | Gives the step a completion rule without audio |
| Drift check | Compares a sorted dump of every table, not file bytes | SQLite's file header changes between Node versions |

## Milestone 3, C1 review (owner)

- The `explore` activity is accepted. Audio references are not needed in C1; they come with the audio milestone (M4).
- Colour swatches stay `proposed` (unreviewed). The palette is not final.
- C1 is **not** closed until the second-press and force-close device runs pass. C2 is **not** authorized yet.
- For C2 the owner recommends accepting: replay completed lessons; keep best stars plus the resume point;
  keep progress for removed lessons. Extra requirement: replaying a completed lesson creates a new attempt
  and never deletes the previous best result.

## Milestone 3, C1 closed

Closed by the product owner on 2026-12-03 after two Android device runs (first install, then a run
after force-close with the installed database reused). Known gaps: one Android phone (model not
recorded), iOS not run natively, no low-end phone, wording and colours unreviewed. C2 needs its own approval.

## Milestone 3, C2: approved and engineer choices

Approved by the owner: replay of a completed lesson is allowed and starts a new attempt; keep the best
stars plus the resume point; keep progress for lessons removed from content; replay never deletes or
lowers the previous best; `attempts` goes up only when a genuinely new attempt starts; step results
are kept for the latest attempt only and cleared when a replay starts; `completed_at` is the latest
successful completion and is not cleared by a replay; resume only when the saved content hash and step key
are valid, otherwise restart from step 1 keeping best stars and the attempt count.

| Choice (engineer, change on request) | Value | Why |
|---|---|---|
| `status` meaning | The current attempt (`in_progress` / `completed`) | Replay sets `in_progress`; history is in `completed_at` and `best_stars` |
| Completing an already completed lesson | No-op | A double tap must not move the date |
| Which steps have saved results | Scored (practice) steps only | Review is not scored; welcome, flashcards and explore have nothing to score |
| Saving needs the same content hash | Yes (`stale-content`) | A run cannot write into an attempt that belongs to different content |
| Device check database | A scratch file, `c2-check.db`, with the real migrations and code | The check must not create fake children in the real profile list |

## Milestone 3, C2 review (owner)

C2 implementation, tests and results accepted. **Approved:** a restart because the lesson's content hash
changed, or because the saved step key no longer exists, does **not** increment `attempts`. It is the same
attempt restarting from step 1; best stars and the historical attempt count are preserved. (Already
implemented and tested; documented in `data.md`.) C2 is not closed until the pending device checks are done.

**C3 decisions (owner), for when C3 is approved. C3 is not authorized yet.**
1. Unavailable object lessons are **hidden** until their illustrations are ready. No locked or incomplete lessons are shown.
2. All available lessons are open. No sequential locking.
3. Completion shows stars and a positive, encouraging message only. No extra rewards and no pressure.
4. Marathi interface wording and educational content are marked as **requiring native-speaker review before public release**.

## Milestone 3, C3: lesson screens (engineer choices, change on request)

| Choice | Value | Why |
|---|---|---|
| Opening a completed lesson | Shows best stars; a replay starts only on "Play again" | A replay is a new attempt, so it must be a choice |
| Content loading | After the first screen, and lazily (the content code is not imported by any start-up file) | The schema library is large and the bundler evaluates top-level imports at start-up |
| Content language | Follows the interface language; English has no lessons | English has no content database yet |
| Stars | A text glyph (★), not an emoji | No emoji in the UI |
| Practice layout | Visual shown: pick its name from three words; name shown: pick its visual from three tiles | Both directions of the activity, silently |
| "Next" after a right answer | Child taps Next (no automatic advance) | No time pressure |
| Placeholder tile | A dashed soft tile with a plain picture motif, no text | Never gives an answer away |
| Artwork lookup | Not built (needs the registry, planned for C4); do not approve any illustration yet | No artwork exists |

Owner decisions applied: unavailable object lessons are hidden; all available lessons are open; completion shows
stars and an encouraging message only; Marathi wording and educational content are marked for review (`docs/review-needed.md`).

## Milestone 3, C3: layout rules found on the phone

| Rule | Why |
|---|---|
| The button that moves a lesson on lives in a fixed footer, never in the scrolling part | A child must never scroll to find it; seen on a 792 dp phone |
| Button labels span the full button width | A label sized from its text was clipped to its first word |
| A symbol's size depends on how many letters a reader sees, not on code points | क्ष and अं are one letter each |

## Lesson grouping of the consonants (owner)

The व्यंजने lessons follow the printed alphabet chart: **one chart row is one lesson** (क ख ग घ / च छ ज झ / ट ठ ड ढ ण /
त थ द ध न / प फ ब भ म / य र ल व श / ष स ह ळ क्ष ज्ञ). Lesson ids are unchanged, so progress stays attached to them: best
stars from the old grouping stay on the same lesson id, and an interrupted attempt restarts (the content hash changed).
ङ and ञ are left out (neither begins everyday words and the chart gives them no example word; owner confirmed both). The word for ऐ stays **ऐरावत** (owner's choice; the chart has ऐरण). 

The स्वर lessons also follow the chart rows (owner): अ आ इ ई उ ऊ / ऋ ए ऐ ओ औ अं / अः ॲ ऑ (6, 6 and 3 letters). The third lesson has
three letters, so (like any 3-item lesson) it skips the explore grid and the mixed practice.

## Roadmap, characters and avatars (owner, after the visual-direction review)

| # | Decision | Notes |
|---|---|---|
| A23 | Roadmap is **M0 to M9**: M4 Audio and narration; M5 Characters, artwork and visual experience; M6 Games, tracing and rewards; M7 Parent dashboard and monetization; M8 QA, performance and privacy; M9 Beta and public launch. **No M10** | `docs/IMPLEMENTATION_PLAN.md` |
| A24 | Additional language packs are **post-launch expansion**; the architecture keeps adding a language free of a separate app | Does not delay the core app |
| A25 | Marathi curriculum breadth grows progressively alongside M4 to M6 | Not its own milestone |
| A26 | Downloadable content: parent-facing download management in M7; offline delivery, installation, recovery and reliability validation in M8 | Builds on the C0 installer |
| A27 | Characters: **Gajju** (friendly blue baby elephant, main learning companion and face of the app), **Mithu** (small blue bird, Gajju's playful companion and helper), **Chintu** (human boy), **Gauri** (human girl). Appearance, poses and expressions are decided in M5 model sheets | `docs/VISUAL_DIRECTION.md` |
| A28 | Child profiles use **selectable illustrated avatars**, never photo uploads. The collection matches the final character-art style and includes Gajju, Mithu and other suitable illustrated options | Delivered in M5. The current colour-and-letter avatar remains until then |
| A29 | The latest 3D mockup is a **conceptual reference only**, kept in `docs/visual-reference/`; the first mockup is superseded | Not final artwork; not a pixel-perfect specification |
| A30 | C4 is technical hardening and Milestone 3 close-out only. No visual redesign; budgets: first screen under 1 s, lesson list under 500 ms, lesson open under 500 ms; legacy removal in its own commit | `docs/MILESTONE_3_C4_PLAN.md` |
| A31 | C4 final accessibility decisions: buttons darkened for 4.5:1 with white text (orange `#D23F10`, teal `#007F72`), stars outlined, explored outline strengthened; text follows the phone's size setting up to 200% | Enforced by tests; same hues, no other visual change. C4 stays open until the owner's device checks pass |

## Milestone 4 (audio and narration), owner decisions after the plan review

| # | Decision | Notes |
|---|---|---|
| A32 | D1: adult voice artists for the narrator and for Gajju. Narrator warm, clear, consistent, native Marathi; Gajju cheerful and playful by performance, **no reliance on pitch-shifting** | `docs/MILESTONE_4_PLAN.md` section 4, `docs/audio-recording-brief.md` |
| A33 | D2 **deferred**: a Marathi language educator decides whether letters are taught by name, sound or both. No letter clip is recorded or finalised before that | Review sheet: `docs/audio-pronunciation-review.md` |
| A34 | D3: no unexpected audio on opening a screen; automatic narration off by default with a parent setting; character reactions may follow the child's interaction when enabled; **separate controls** for narration, character voices and sound effects, plus a master switch | Plan 5.1 and 9.1 |
| A35 | D5: respect the iOS silent switch; duck (not pause) other audio during short clips and restore immediately after; stop on navigation, backgrounding, calls and headphone disconnection; **never resume automatically** | Plan section 8 (the library can auto-resume; the manager must prevent it; tested in A0) |
| A36 | All production Marathi recordings are approved by a native Marathi speaker; recordings stay independent of curriculum data and lesson progress; no network audio streaming; missing or corrupt audio never blocks lesson completion | Plan sections 7, 10 |
| A37 | The audio size (213 clips, 2.6 MB) is an estimate, re-derived from sample durations after a pilot; a small pilot recording batch (about 30 clips, no letters) comes before the full production recording | Plan 11.4, 11.5 |
| A38 | Phases A0 to A4, each with its own plan, acceptance criteria and approval; no phase starts without approval, and none starts while Milestone 3 acceptance is pending | Plan section 15 |
| A39 | Milestone 3 stayed "implemented, acceptance pending" until the owner confirmed acceptance (done: A53) | `docs/MILESTONE_3_CLOSEOUT.md` section 7 |

Further M4 decisions (owner, after the revision-2 review):

| # | Decision | Notes |
|---|---|---|
| A40 | D4: sound preferences are stored **per child in the existing `child_settings` table; no database migration**; switching the active child applies that child's preferences | Plan 9.1; tested in A2 |
| A41 | D6: the separate sound-effects **channel and parent setting stay in the architecture**; **no production sound-effects library is created or recorded in M4**; initial effects scope empty or developer-only test tones; no background music, no repetitive effects; production effects may be considered later | Plan 2.3 |
| A42 | D7: the "listen and pick" activity is **deferred to M6** (Games and Activities); not implemented in M4 | |
| A43 | D8: **no in-app volume slider**; device volume controls; separate on/off settings for narration, character voices and sound effects | Plan 9.1 |
| A44 | D9: **master recordings stay outside the repository**; the studio keeps its originals and the owner keeps a separate private backup under their control; the repository holds only approved, production-ready audio the build needs; backup, licensing and handover are documented | `docs/audio-handover.md` |
| A45 | **Mandatory A0 requirement: audio must never resume automatically** after a call, alarm or other interruption. If `expo-audio` resumes, the manager must reliably prevent it; if the library cannot, A0 reports the limitation and proposes an alternative. **The requirement is not weakened** to suit the library. A0 stays developer-only and does not touch lesson behaviour, curriculum or production audio | Plan 8.2; `docs/MILESTONE_4_A0_PLAN.md` |
| A46 | D2 stays **deferred** until a qualified Marathi language educator is identified and approves the pronunciation convention; letter clips are not finalised or recorded before that | `docs/audio-pronunciation-review.md` |
| A47 | The A0 plan (test cases, expected reports, acceptance criteria) is written and awaits approval; A0 does not start until Milestone 3 is accepted and the plan approved; A1 and later phases need separate approval | `docs/MILESTONE_4_A0_PLAN.md` |

Owner approval of the A0 plan and clarifications:

| # | Decision | Notes |
|---|---|---|
| A48 | The A0 plan is **approved**: test scope, T1 to T19, the developer-only synthetic tone, report format, acceptance criteria. **A0 coding starts only after the owner explicitly confirms Milestone 3 acceptance** (M3 remains "implemented, acceptance pending") | `docs/MILESTONE_4_A0_PLAN.md` section 11 |
| A49 | D6: the effects setting key stays in the architecture; the effects row is **hidden until production sound effects exist** | |
| A50 | S1 to S3 may be investigated and implemented within A0; **S4 only with separate approval**; **S5: stop, report the limitation and alternatives; no patch or library replacement without approval** | |
| A51 | No-auto-resume is mandatory: **3 of 3** successful tests each for calls, alarms and other-app interruptions | |
| A52 | The synthetic tones and all A0 utilities are excluded from normal production builds. A1 is not started automatically: after A0 a full report and a go or no-go recommendation, then a separate approval | |

No M4 decision is open except D2 (the educator).

| # | Decision | Notes |
|---|---|---|
| A53 | **Milestone 3 is accepted** by the owner (2026-12-03). C4 is closed. A0 implementation is authorised under the approved plan; **A1 does not start without separate approval** | `docs/MILESTONE_3_CLOSEOUT.md` section 7 |
| A54 | **A0 is implemented and was run on the owner's phone**; strategy S1 is the candidate for the no-auto-resume requirement. **The gate is NOT formally confirmed by the owner**: it needs T7, T8 and T9 each 3 of 3 with the same strategy, and must not be inferred (see A55). Evidence levels: `docs/MILESTONE_4_A0_REPORT.md`. S4 and S5 were not triggered | iOS untested; only one T7 run is backed by a report text |

Owner decisions on the A1 plan (revision 3) and the A0 gate:

| # | Decision | Notes |
|---|---|---|
| A55 | **A0 acceptance gate:** before A1 implementation the owner must explicitly confirm the A0 no-auto-resume requirement: T7 (call), T8 (alarm), T9 (other app) each 3 of 3, all with the same selected strategy. This confirmation is not inferred from repository status or earlier summaries | `docs/MILESTONE_4_A1_PLAN.md` section 0 |
| A56 | **A1 plan approved as a design; A1 stays "planned, awaiting implementation approval".** Not authorised: A1, A2, or any production recording work, until the owner confirms A0 acceptance and authorises A1 | |
| A57 | Asset id grammar `<locale>.<speaker>.<category>.<key>`; stable ids with explicit recording **revisions**; `zxx` reserved for genuinely language-neutral audio | A1 plan 2 |
| A58 | Master, working, candidate and reviewed recordings stay **outside the repository**; no master recordings, personal recording data or private contracts in the repository | `audio-handover.md` |
| A59 | The `promote` helper may measure technical facts but must **never grant approval or change an approval status automatically** | A1 plan 5.1 |
| A60 | The manifest schema with `planned` / `pending` defaults; **human approval explicit and auditable** (approval and review references, append-only history); replaced recordings keep revision history and hashes; a production asset is **never silently replaced** | A1 plan 0.1, 3 |
| A61 | Format profile AAC-LC `.m4a` mono 48 kHz about 64 kbps **subject to validation in A0 and the A3 pilot**; **150 KB per clip and 4 MB per language pack are provisional engineering caps**, not confirmed production guarantees; A3 pilot measurements decide the final encoding and size budgets | A1 plan 7 |
| A62 | **Metadata-only seeding**; no fake production recordings. A silent test fixture only if strictly test and developer only and excluded from production | A1 plan 8 |
| A63 | The recording brief, handover document, pronunciation sheet and M4 plan are aligned to the new asset ids and revision model | done with this decision |
| A64 | **A0 evidence, corrected after reading the full report:** T7 3/3 valid, T8 3/3 valid, **T9 2/3 valid** (one recorded T9 pass was invalid: a T8 test that was never interrupted was recorded as T9 because of two panel flaws, now fixed). All with strategy S1. **The gate is not met in evidence yet; the owner's explicit confirmation (A55) and the authorisation of A1 implementation are pending and not inferred** | `MILESTONE_4_A0_REPORT.md` |
| A65 | **Owner's explicit acceptance of A0 and authorisation of A1 implementation (2026-12-03), in the owner's words:** "I accept A0 with T9 at 2 valid passes plus one invalid run, and I authorise A1 implementation." Evidence on file: T7 3/3 valid, T8 3/3 valid, T9 2 valid plus one invalid run, all strategy S1, no unrequested sound in any log. The gate is accepted by the owner on that evidence, not because it is 3/3. **Scope authorised: A1 only.** A2, A3, production recording, letter clips and M5 remain unauthorised | `MILESTONE_4_A0_REPORT.md`, `MILESTONE_4_A1_PLAN.md` |

Delivery of A1:

| # | Decision | Notes |
|---|---|---|
| A66 | **A1 (audio asset tooling and manifest) is implemented and awaits the owner's acceptance.** It was built from `MILESTONE_4_A1_PLAN.md` revision 3 (the owner's brief said "revision 2, commit ee7157a"; that commit holds revision 3). 136 planned assets seeded; no recording, no approval, no letters; 109 new tests; normal Android bundle unchanged at 4,571,236 bytes. **A2 has not started and needs separate approval** | `docs/MILESTONE_4_A1_REPORT.md`, `docs/audio-authoring.md` |
| A67 | **A1 final acceptance audit:** the approved plan is `MILESTONE_4_A1_PLAN.md` revision 3 (commit `ee7157a`). A gap was found and closed: release and pilot profiles were not run by any build, so they now gate EAS production builds, a release workflow and an optional APK input; ordinary builds are unaffected. The `--base` check now fails closed and uses the merge base. EAS hook name unverified (docs unreachable) | `docs/MILESTONE_4_A1_REPORT.md` section 8 |
| A68 | **A1 production gate verification:** every EAS profile except `development` and `preview` is a release build (fail closed); the APK workflow's `audio_profile` was replaced by `build_kind` test or release, and release cannot skip the gate; hook and variable names verified from Expo's docs source, but **not yet seen running in a real EAS build**; no branch protection or tag rules exist (owner setup in the report). **Owner to decide:** whether push-triggered phone-test APKs may stay un-gated as `test` builds | `docs/MILESTONE_4_A1_REPORT.md` section 9 |
| A69 | **A1 accepted and closed by the owner (2026-12-03)**, commits 1e3f7b9, 313834b, 5ef9e3f, 119362b. EAS hook execution in a real production build stays unverified; branch protection and tag rules stay owner tasks; test APKs stay available; 136 assets planned and unapproved; no recordings; A2 not started. The owner asked for the A2 plan only (`MILESTONE_4_A2_PLAN.md`) | `docs/MILESTONE_4_A1_REPORT.md` section 10 |

Owner decisions on the A2 plan (2026-12-03):

| # | Decision | Notes |
|---|---|---|
| A70 | **A2 design approved; A2 implementation NOT authorised.** The seven decisions below are approved; nothing is implemented | `docs/MILESTONE_4_A2_PLAN.md` revision 2 |
| A71 | A reusable presentational `SpeakerButton` is built in A2 and is **not placed on lesson screens** (that is A3) | Q1 |
| A72 | The parent **Sound screen entry is hidden until at least one approved production clip exists** (`hasApprovedClips()` on the registry; developer tones and fixtures never count); the screen, route, storage and tests are complete in A2 | Q2, R8 |
| A73 | A **separate Sound screen with child-selection chips**, not the profile editor | Q3 |
| A74 | The **A0 prototype is kept until A2 is accepted**, then deleted only in a separate cleanup commit | Q4 |
| A75 | **T7, T8 and T9 must each pass 3 of 3 on the production AudioManager with the same interruption-handling strategy**; mandatory for A2 acceptance | Q5 |
| A76 | **Audio focus is released after each clip and prompt restoration of other audio is verified** (observation, proposed criterion about one second) | Q6 |
| A77 | **No new dependency, library patch or `mixWithOthers` without separate approval** | Q7 |
| A78 | Explicit A2 requirements R1 to R8: per-child independence; no audio on launch, Home, screen open or profile switch; stop on navigation, background, calls, alarms, other apps and headphone disconnect; never auto-resume; ignore late events from cleared or replaced sources; graceful missing or invalid clips; lazy loading; settings architecture ready for A3 while the Sound screen is hidden. New device test T16 (rapid replace) added | plan section 0.1 |
| A79 | **A2 implementation AUTHORISED (2026-12-03)** under plan revision 2. Confirmations: U2 developer panel is the only access to the Sound screen in developer builds (never normal navigation or production); U5 about one second focus restoration, observed by listening; T7, T8, T9 3 of 3 and T16 mandatory on the production manager; headphone and Bluetooth tested only if hardware exists, else documented as unverified; no iOS claim without an iOS device. Not authorised: A3, recordings, letters, lesson integration, curriculum, M5, new dependencies, library patches, `mixWithOthers` | `docs/MILESTONE_4_A2_PLAN.md` |
| A80 | **A2 device evidence recorded (not acceptance):** on the owner's Android 36 phone the production AudioManager (S1) passed T7, T8 and T9 each 3 of 3 with every run valid and zero unrequested sounds. T16, the focus observation and the per-child device check are outstanding; A2 remains not accepted | `docs/MILESTONE_4_A2_REPORT.md` section 5.1 |
| A81 | **A2 focus restoration observed (T17): YES** on the owner's Android 36 phone with the default configuration (session not released after each clip, `duckOthers`); an observation by ear, not a measurement. T16 (0 of 3) and the per-child device check are still outstanding; A2 not accepted | `docs/MILESTONE_4_A2_REPORT.md` section 5.1 |
| A82 | **A2 T16 recorded: 3 of 3 PASS** (20 requests, 1 finish, 0 unrequested each), with the caveat that 0 stale events arrived because the clips were replaced before they started; stronger T16b proposed, owner to decide. A child switch was silent on the device. Outstanding: per-child independence answer, start-up timing check; A2 not accepted | `docs/MILESTONE_4_A2_REPORT.md` section 5.1 |
| A83 | **A2 passed by the owner with deferred checks (2026-12-03).** Owner's words: "Finish it off... Let's see this later...for now pass it". Passed on: T7, T8, T9 each 3 of 3 on the production manager, T16 3 of 3, T17 YES by ear, silent child switch, automated checks and CI. **Deferred, not verified:** per-child independence on the device, start-up timing with the A2 build, T16b, headphones/Bluetooth, screen lock, iOS, a second device. A3 and everything else stay unauthorised; the A0 prototype deletion (Q4) awaits the owner's go | `docs/MILESTONE_4_A2_REPORT.md` section 7 |
| A84 | **A3 plan (revision 1) and the pilot script sheet submitted for the owner's review; nothing authorised.** The plan defines the step-to-clip mapping, speaker buttons, Gajju reactions, automatic narration, failure handling, the parity tests (progress and stars identical with audio on, off, failing, missing, interrupted, stormed) and a 28-clip pilot (6 prompts, 10 words, 2 titles, 10 Gajju lines; no letters; `pick-answer` held). Ten owner questions (Q1 to Q10) are in plan section 10. The script sheet is wording only: all Marathi wording and pronunciation need educator and native-speaker approval; no pronunciation is given | `docs/MILESTONE_4_A3_PLAN.md`, `docs/audio-pilot-script-sheet.md` |
| A85 | **A3 design direction approved (2026-12-03): Q1 to Q6, Q8, Q10; Q7 in principle (subject to the count reconciliation, now documented); Q9 open.** Owner additions: the asset count reconciled (12 existing + 16 new = 28 pilot clips; 17 new planned assets including the held `pick-answer`; manifest 136 to 153, not edited); the word-plus-reaction sequence evaluated for repetition, listening fatigue and timing in the pilot (plan 6.4, with thresholds to confirm and fallbacks F1 to F5); progress parity a strict invariant INV-1 (plan 2.10, fault injection, a mutation check per item, cannot be waived). **Not authorised:** A3 implementation, the manifest edit, any recording | `docs/MILESTONE_4_A3_PLAN.md` sections 2.10, 3.1, 6.4, 10, 11 |
| A86 | **A3 plan revision 3: the owner's decisions of 2026-12-03.** Q7 approved (28-clip pilot = 12 existing planned + 16 new; `pick-answer` held; the manifest is not modified; A3.2 needs separate authorisation). 6.4 approved with median at most 3.5 s and maximum at most 5 s, actual measurements and reviewer feedback recorded, and the thresholds must not compromise natural Marathi pronunciation or delivery. **INV-1 approved as a strict permanent invariant.** Q9 answered: qualified Marathi language educator (educational correctness and pronunciation), native Marathi speaker (naturalness, clarity, child-friendly delivery), owner final approval. Voice-artist research and shortlisting allowed; **no contract and no recording** until scripts are approved and recording and usage rights are agreed. **A3 implementation BLOCKED until the owner explicitly confirms A2 acceptance** (outstanding A2 device report); documentation only meanwhile | `docs/MILESTONE_4_A3_PLAN.md` sections 10 and 11 |
| A87 | **A2 formally ACCEPTED by the owner and A3 implementation AUTHORISED (2026-12-03)** under `MILESTONE_4_A3_PLAN.md` revision 3. A2 evidence: T7, T8, T9 each 3 of 3, T16 3 of 3, T17 YES (by ear), per-child independence verified on the device (persisted after restart, silent switching). Gaps retained: T16b untested, headphone/Bluetooth untested, iOS unverified, start-up timing deferred. **Not authorised by the same message:** the A3.2 manifest edit (the manifest stays at 136 assets), recording or importing production audio, contracts, curriculum changes, M5 | `docs/MILESTONE_4_A2_REPORT.md` section 8; `docs/MILESTONE_4_A3_PLAN.md` |
| A88 | **A3 code implemented (2026-12-03), NOT accepted, not device-tested.** Manifest unchanged (136 planned, 0 approved); no recording, contract, curriculum or M5 work. INV-1 proved by parity tests over eleven audio conditions with fault injection and by deliberately breaking the real code four ways (all caught). Findings recorded: distractor words are silent in the pilot; the normal JS bundle grew +53.5 KB (cumulative +71.7 KB since A1, over the proposed 60 KB): **owner to accept or raise the figure** | `docs/MILESTONE_4_A3_REPORT.md` |
| A89 | **A3 first device report: defect found and fixed.** A stale status event from the previous clip, delivered 10 to 16 ms after the next request, was taken for the new clip starting and then being paused: the new step's opening tone was cut and counted as an interruption (2 of about 45 requests). Fixed in `expoEngine` (status ignored for 60 ms after a request) with a regression test that fails without it. This is the T16b case, now observed on the device; the fix touches A2-accepted code (bug fix, no behaviour change otherwise). Not yet re-confirmed on the phone; answer reactions not yet heard | `docs/MILESTONE_4_A3_REPORT.md` |
| A90 | **A3 second device report: second adapter defect found and fixed.** The report came from the OLD build. It showed more false interruptions and one false `UNREQUESTED` 11 ms after a step-change stop (the cleared clip's last `playing` status). Fixed in `expoEngine`: status events are ignored for 60 ms after a clear as well as after a request; the watchdog skips the window. Regression tests (one fails without the fix). Not yet re-confirmed on the phone; accepted-A2 code touched again (bug fix only) | `docs/MILESTONE_4_A3_REPORT.md` |
| A91 | **A3 third device report (new build): interruptions 0, unrequested 0, failures 0 in 65 requests; welcome tones heard; no false alarm in about 22 step-change stops.** Right-answer reactions, completion step, other lessons, sound-off parity, TalkBack, real interruptions still unverified. **Not A3 acceptance and not the bundle-size decision**; both remain the owner's explicit decisions | `docs/MILESTONE_4_A3_REPORT.md` |
| A92 | **A3 ACCEPTED by the owner (2026-12-04, "a3 accepted").** Gaps carried forward (see the report): right-answer reactions, completion step, other lessons, sound-off parity, TalkBack, real interruptions, headphones, iOS, real voices. **Bundle-size cap (+71.7 KB vs 60 KB) was open at that time; resolved by A93.** Nothing further authorised: no manifest edit, recording, contracts, curriculum, M5 | `docs/MILESTONE_4_A3_REPORT.md` |
| A93 | **M4 bundle budget revised: cumulative production JavaScript growth ceiling 75 KB (owner, 2026-12-04).** Original proposal: 60 KB; A3 exceeded it by 11.7 KB (measured +71.7 KB, +71,710 bytes since A1). The 75 KB figure is a **hard ceiling, not a target** (headroom about 3.3 KB). Any future change that would exceed it needs investigation and explicit owner approval. Documentation only; no code, test, manifest, asset or build change; nothing else authorised | `docs/MILESTONE_4_PLAN.md` budget table; `docs/MILESTONE_4_A3_REPORT.md` |
| A94 | **A0 prototype REMOVED (owner-authorised cleanup, 2026-12-04; A74 condition met after A2 and A3 acceptance).** Removed: `src/dev/spikes/AudioA0Check.tsx`, `src/dev/spikes/audioA0/` (eventLog, guardedPlayer, results, stats) and `__tests__/dev/audioA0.test.ts` (23 tests); the panel's registration in `SpikesScreen`. **Kept on purpose:** the seven `spike-a0-tone-*.wav` files (shared: the A2 panel and the A3 pilot tones use them), the `AUDIO_A0_PANEL` and `spike-a0-tone` bundle-guard markers, the production manager and adapter, A2 settings and Sound screen, A3 lesson audio and panel, manifest and tooling, and all A0 documents and evidence. The removed code stays in git history (last present at `3b60602`). Production bundle unchanged by the cleanup (same Hermes hash). Ceiling 75 KB (A93) unchanged | `docs/MILESTONE_4_A0_REPORT.md`; commit of this change |
| A95 | **A3.2 pilot manifest update MADE (owner-authorised 2026-12-05).** Manifest 136 to **153 planned assets, 0 approved**: 17 new planned assets (6 narrator prompts and 10 Gajju lines for the pilot, plus the held `prompt.pick-answer`), each revision 1 `planned` with null file, hash, bytes, duration, recording and **transcript** (no unapproved script wording copied), source `free`. The only change to existing assets: `requiredIn` `["release"]` to `["pilot","release"]` on the 12 existing pilot assets (10 words, 2 titles). **Exactly 28 assets are required in the pilot profile; `pick-answer` is `requiredIn: ["release"]` only (held outside the pilot, still required for release); no schema field was added.** `audio:check --profile pilot` fails with exactly 28 unapproved-asset problems and `--profile release` with 153, as intended. No recording, audio file, contract, artist contact, curriculum or application change; 75 KB ceiling (A93) unchanged (registry still empty) | `audio-src/mr-IN/manifest.json`; `__tests__/audio/pilotManifest.test.ts`; `docs/MILESTONE_4_A3_PLAN.md` 3.1 |
| A96 | **A3.3 Pilot Script Review package built (owner-authorised 2026-12-05); milestones renumbered.** A3.3 is now the pilot script review; **A3.4 is voice artist casting and contracts** (not started); recording is a later, separately authorised phase. `audio-pilot-script-sheet.md` revision 2 holds the only copy of the wording (28 clips, all DRAFT / UNAPPROVED, per-clip purpose, context, gloss, delivery, recording type); English glosses are engineer-provided and non-authoritative; the two comparison sentences stay optional review aids (not assets, not in the 28); `finish.three-stars` is reviewed as the complete spoken sentence in context against the app's separate on-screen title and message. `audio-pilot-review-log.md` records sign-off by role (educator, then native speaker, then owner); any wording change after a stage resets later approvals for that clip. Test `pilotScriptSheet.test.ts` (18). Manifest unchanged (153 planned, 0 approved); no code, recording, artist contact, contract, curriculum change, A3.4 or M5 | `docs/audio-pilot-script-sheet.md`; `docs/audio-pilot-review-log.md`; `__tests__/audio/pilotScriptSheet.test.ts` |
| A97 | **A3.3 owner wording consolidated (2026-12-05): wording decisions only, NOT recording approvals.** The owner personally reviewed all 28 original pilot clips and selected the Marathi wording (recorded exactly in `audio-pilot-script-sheet.md` revision 3): narrator prompts `welcome`, `explore`, `pick-name`, `review`, `try-again`, the two lesson titles as spoken sentences, the ten item words accepted as spoken forms (नारिंगी kept, not केशरी; not a formal pronunciation sign-off), ten Gajju lines (`correct.a` to `.d`, `retry.b` changed, the rest kept), and `finish.three-stars` unchanged and unsplit. Four statuses are tracked separately per clip: owner wording selected (done), educator review, native-speaker naturalness review (pending), production recording approval (pending, not authorised); a wording change after a stage resets later stages. **The owner approved a variation-based picture-finding question: four narrator variations (कुठे आहे? / कुठे दिसतंय? / शोधून दाखव! / दाखव बरं!), a proposed pilot of 31 clips; the manifest and lesson mapping stay at 28 (153 assets) until separately authorised.** Id scheme (recommended `prompt.pick-picture-suffix.a` to `.d`, retiring the unapproved unsuffixed id before any approval), migration and a deterministic, resume-stable, INV-1-safe selection rule are proposed only. One substring overlap recorded for the educator: `correct.c` "एकदम" contains "एक". Documentation and tests only: no manifest, mapping, code, recording, artist contact, contract, A3.4 or M5; 75 KB ceiling (A93) unchanged | `docs/audio-pilot-script-sheet.md` (rev. 3); `docs/audio-pilot-review-log.md`; `__tests__/audio/pilotScriptSheet.test.ts` |
| A98 | **A3.3 final Marathi context and naturalness review REPORT prepared (documentation only; engineer screening, not an educator or native-speaker review).** All 40 combinations (four picture-finding variations by ten pilot words) assessed in `docs/audio-pilot-language-review.md`: variation 1 has no finding; variation 2 needs a gender-agreement decision with all ten words (neuter "दिसतंय"); variations 3 and 4 are clear after the five colours but **ambiguous after the five numbers** (numeral versus quantity); `explore` is the one polite-plural command among otherwise informal or inclusive narrator lines (alternatives shown separately; none applied). Option B ids (`prompt.pick-picture-suffix.a` to `.d`) checked compatible with the id grammar, rule 19 (retiring an unapproved asset is allowed) and a resume-stable selection design. **Proposed pilot 31; manifest and mapping stay at 28 (153 assets) until separately authorised.** Owner wording unchanged; no manifest, mapping, code, recording, approval, artist contact or contract change; A3.4 and M5 not started | `docs/audio-pilot-language-review.md`; `__tests__/audio/pilotLanguageReview.test.ts` |
| A99 | **A3.3 educator and native-speaker REVIEW PACKAGE prepared (documentation only; 2026-12-05).** `docs/audio-pilot-educator-review-package.md` puts the remaining language decisions in front of the reviewers: Q1 variation 2 ("कुठे दिसतंय?" owner-selected versus "कुठे दिसतोय?", per colour word), Q2 the number commands ("हा अंक शोधून दाखव!", "हा अंक दाखव बरं!", optional "हा अंक कुठे आहे?"), Q3 to Q5 the shared, colour and pool questions, Q6 the complete `explore` sentence in flashcard, number and colour contexts, Q7 whether "चित्र" suits those contexts, Q8 narrator register, Q9 ten earlier open points, Q10 pronunciation notes, Q11 owner-only decisions. All owner-selected wording is shown exactly as recorded; all spoken sequences and the proposed id structure are included; every question has blank decision and sign-off fields for the educator, the native speaker and the owner. **Nothing is marked approved by anyone; no line is approved for recording.** The current 28-clip pilot and the 153-asset manifest are unchanged; the proposed 33 is not in the manifest. No reviewer or artist contact, A3.4, recording or M5 | `docs/audio-pilot-educator-review-package.md` |
| A100 | **Educator review package revised (revision 2, 2026-12-09; documentation only).** Q6, Q7 and Q8 are consolidated into one review of the complete `explore` instruction (Q6: three contexts, the educator recommends one natural sentence for picture, number and colour lessons; the register decision Q6.2 and the "चित्र" question Q6.3 stay explicit and separate; Q7 and Q8 remain only as pointers so earlier references stay valid). Q1, Q2 and Q3 require judging the complete joined audio sequence. Q10 gains explicit fields for pronunciation examples or audio references (references only; no audio file, link or name in the repository). Q9.10 (spoken versus on-screen text) moved to the owner-only decisions as Q11.4. New Q12 asks whether the 250 ms gap (about 0.5 s with clip edge silences, engineer's arithmetic) sounds natural and whether any clip needs a different pause or intonation. The three roles stay distinct; everything stays DRAFT / UNAPPROVED and no box is ticked. Manifest unchanged: 28 pilot clips, 153 planned, 0 approved; 33 remains a proposal. New documentation test `pilotReviewPackage.test.ts` (14). No application, manifest, mapping, id, audio or approval change; no artist contact, audio generation, A3.4 or M5 | `docs/audio-pilot-educator-review-package.md`; `__tests__/audio/pilotReviewPackage.test.ts` |
| A101 | **Native Marathi Speaker's answers RECORDED in the review package (revision 3, 2026-12-09; documentation only).** Collected in an interactive questionnaire in the project chat from a person who said they are a native Marathi speaker; recorded as the Native Marathi Speaker role only (not educator review, not owner confirmation, not recording approval; given before the educator, out of the planned order). Answers: Q1 both "कुठे दिसतंय?" and "कुठे दिसतोय?" fine; Q2 both number commands good; Q3 "कुठे आहे?" natural after all ten words; Q4 both colour lines fine; Q5 separate pools; Q6.1 option B ("प्रत्येक चित्राला हात लावून बघ."); Q6.2 all informal; Q6.3 keep "चित्र"; Q9.1 to Q9.9 fine except Q9.7 (`retry.c` sounds like an instruction; recommended replacement "अरे, जवळजवळ जमलं! छान!"); Q12 pause cannot be judged, and the word should have a level tone before a question (an open design question that could add clips). **Two recommended wording changes (`explore` "बघा" to "बघ"; `retry.c`) are recorded as recommendations only and are NOT applied: the owner-selected wording stays unchanged until the educator has reviewed and the owner has confirmed.** Q10, all of Q11 and every educator answer are still open. Manifest unchanged (28 pilot clips, 153 planned, 0 approved); 33 stays a proposal; no mapping, code, script sheet, review log, id or audio change; no artist contact, A3.4 or M5 | `docs/audio-pilot-educator-review-package.md` (Part G); `__tests__/audio/pilotReviewPackage.test.ts` |
| A102 | **Q10 and Q11 recorded in the review package (revision 4, 2026-12-09; documentation only; owner-confirmed).** **Q10:** preliminary Native Marathi Speaker observations for चार, पाच, निळा, पिवळा, नारिंगी, तीन and the other words (written comparisons only; no audio example or external reference); overall **INCOMPLETE**; recorded in the native-speaker columns only; **not qualified educator approval**; educator columns blank. **Q11 owner decisions:** Q11.1 Option B (lettered ids `.a` to `.d` plus `.num-a` and `.num-b`; the old unlettered id is retired only when implementation is separately authorised); Q11.2 33 clips as the proposed scope without the optional "हा अंक कुठे आहे?" question (a scope decision only; the manifest still holds 28 pilot clips and 153 planned assets); Q11.3 **NOT YET** (no change to the manifest, lesson mapping, application code or implementation tests); Q11.4 **UNDECIDED for every screen** (`explore`, `welcome`, `try-again`, lesson titles; existing spoken and on-screen wording retained). The informal spoken `explore` ending in "बघ" is a recommendation subject to educator review, not an approved wording change. All review statuses otherwise unchanged: educator review pending on everything; owner confirmation of the reviewed questions pending; recording approval not authorised. No script sheet, review log, manifest, id, mapping, code or audio change; no ElevenLabs audio, artist contact, A3.4 or M5 | `docs/audio-pilot-educator-review-package.md` (Q10, Q11, Part G.7); `__tests__/audio/pilotReviewPackage.test.ts` |
| A103 | **Two owner wording changes and Q10 marked complete (native-speaker side); recorded 2026-12-09, documentation only, owner-authorised.** `prompt.explore` is now the owner-selected "प्रत्येक चित्राला हात लावून बघ." (informal; it was "बघा"); `reaction.retry.c` is now "अरे, जवळजवळ जमलं! छान!" (it was "हरकत नाही, पुन्हा करून बघ!", which the native speaker found sounded like an instruction). Both remain DRAFT / UNAPPROVED; educator review pending; a change restarts later stages (all were pending). The native speaker found the narrator prompts (with "बघ"), the four cheers, the three wrong-answer lines and the three end lines natural; naturalness answers, not approvals; the review log's native-speaker status stays Pending for every clip. Q10 is marked complete on the native-speaker side (earlier INCOMPLETE the same day); not educator approval. Q11.3 stays NOT YET and Q11.4 stays UNDECIDED for every screen (the on-screen texts are unchanged). Script sheet is revision 4, the review package revision 5; the earlier report `audio-pilot-language-review.md` keeps the wording of its date as history. Manifest unchanged (28 pilot clips, 153 planned, 0 approved; transcripts null); no mapping, code, id or audio change; no ElevenLabs audio, artist contact, A3.4 or M5 | `docs/audio-pilot-script-sheet.md` (rev. 4); `docs/audio-pilot-review-log.md`; `docs/audio-pilot-educator-review-package.md` (rev. 5) |
| A104 | **Approval roles clarified (2026-12-09; documentation only).** The owner is recognised as a **native Marathi speaker from Maharashtra and a good Marathi orator**, responsible for spoken-language quality and delivery, and is **not** claimed to be a formally qualified educator. Three **separate** approval dimensions: (1) **owner language approval**: naturalness and fluency, grammar and everyday usage, pronunciation and articulation, intonation, stress, pauses and rhythm, regional usage, child-friendly wording, narrator and Gajju delivery, naturalness alone and in sequences; (2) **educator educational approval**: curriculum and age appropriateness, formal terminology and pedagogical correctness, letter names, sounds and teaching conventions, educational sequencing and learning objectives, specialist orthographic or curriculum questions; (3) **recording approval**: later, per clip in the manifest, separately authorised, not given by (1) or (2). No external educator approval is required for ordinary spoken-language naturalness once the owner has **explicitly** approved it; approval is **never inferred** from the owner being a native speaker, and the owner's "natural" or "fine" feedback stays **feedback** until the owner approves. (1) and (2) are independent; a clip is ready for recording only when both are given and recording is separately authorised; a wording change resets both approvals. **No approval was added:** all 28 clips show owner wording selected and language feedback on record, with owner language approval, educator educational review and recording approval all pending. Owner wording unchanged (including `explore` "प्रत्येक चित्राला हात लावून बघ." and `retry.c` "अरे, जवळजवळ जमलं! छान!"); the Q10 observations and all earlier native-speaker feedback are preserved. Outstanding educator decisions E1 to E6 and owner decisions O1 to O6 are in the review package, G.8. Script sheet revision 5, review package revision 6, review log updated. Manifest unchanged (28 pilot clips, 153 planned, 0 approved); no mapping, code, id or audio change; no ElevenLabs audio, educator or artist contact, recording authorisation, A3.4 or M5 | `docs/audio-pilot-script-sheet.md` (0.2, 7); `docs/audio-pilot-review-log.md`; `docs/audio-pilot-educator-review-package.md` (Part A, G.8) |
| A105 | **Owner language approval GIVEN, clip by clip, for all 28 pilot clips (2026-12-09; owner-confirmed; documentation only).** The owner approved the spoken Marathi of each of the 28 clips individually (six narrator prompts including `pick-picture-suffix` "कुठे आहे?", two titles, ten item words, four cheers, three wrong-answer lines including the owner's `retry.c`, three end lines), for the exact wording of script sheet revision 6; **no clip was revised or held**. Also approved as wording only, **not in the manifest**: "कुठे दिसतंय?" (only this form, not "दिसतोय"), "शोधून दाखव!", "दाखव बरं!", "हा अंक शोधून दाखव!", "हा अंक दाखव बरं!". **O2:** the seven Q10 pronunciation observations are confirmed as spoken-language guidance (the educator keeps letter names, sounds and teaching conventions, E4). **O3 (intonation and pause design): STILL OPEN**, decide after hearing recordings, no recording design planned. **O4 / Q11.4: DECIDED, keep all six screen texts** (explore, welcome, try again, lesson titles, right answer, completion), superseding the earlier "undecided". **O6:** the question-to-dimension mapping is accepted. Question-level owner confirmations: exactly nine boxes ticked (Q1 A, Q2 N2 and N3, Q3, Q4, Q5 separate pools, Q6.1 B, Q6.2 all informal, Q6.3 keep "चित्र", Q10); Q12 not ticked; Q9 filled as "approved via clip N". **This is language approval only, never inferred, tied to the exact wording (a change resets it and the educational review); it is NOT educator educational approval (E1 to E6 pending) and NOT recording approval (not authorised); NO clip is approved for recording.** Wording unchanged. Manifest unchanged (28 pilot clips, 153 planned, 0 approved; transcripts null); the 33-clip scope stays a proposal; Q11.3 NOT YET; no mapping, code, id or audio change; no ElevenLabs audio, educator or artist contact, A3.4 or M5 | `docs/audio-pilot-script-sheet.md` (rev. 6, 0.3); `docs/audio-pilot-review-log.md`; `docs/audio-pilot-educator-review-package.md` (rev. 7, G.9) |
| A106 | **Reviewer authority updated (2026-12-09; owner-confirmed; documentation only).** The owner is recorded as a **native Marathi speaker from Maharashtra, a good Marathi orator and a qualified Marathi reviewer** (as stated by the owner); **not** described as a formally qualified Marathi educator. The owner may review and approve spoken Marathi naturalness and delivery; grammar, spelling and orthography; Marathi terminology and language correctness; pronunciation and articulation; age-appropriate Marathi wording and expressions; educational-language suitability within the owner's qualification. **Mandatory external Marathi educator approval is removed** for decisions inside that qualification; a **specialist is consulted only** for a genuinely specialised curriculum, pedagogy or phonetics question outside the owner's expertise, when the owner raises one. The owner **may also decide the alphabet letter-sound convention (D2, letters deferred)**, consulting a specialist only if the owner chooses; **no D2 decision is made** and the manifest's letters decision stays "deferred". **Existing owner approvals preserved exactly as given** (28 of 28 clips and five proposed question lines; spoken-language approvals); **not extended** to the added areas by this change; **nothing reset, no wording changed.** The owner's **explicit confirmation of the added areas** (grammar, spelling and orthography, terminology, age-appropriate wording, educational-language suitability) is **NOT yet given** and is a **prerequisite for recording approval**; the former educator items E1 to E6 are the owner's items, recorded as "not required for this pilot" as an external review with no owner approval claimed. **Separate gates, all closed:** the owner's added-areas confirmation, **production authorisation** (permission to start recording and production work), **recording approval** (per clip, after recordings exist). **O3 (intonation and pause design) stays open until actual recordings are heard.** Q11.3 stays NOT YET. Script sheet revision 7, review package revision 8 (G.10), review log updated (column "Educator educational review" replaced by "Owner added-areas confirmation", `Pending` for all 28). Manifest unchanged (28 pilot clips, 153 planned, 0 approved; the five proposed lines outside it); no mapping, code, id or audio change; no ElevenLabs audio, reviewer or artist contact, recording authorisation, A3.4 or M5 | `docs/audio-pilot-script-sheet.md` (rev. 7, 0.2); `docs/audio-pilot-review-log.md`; `docs/audio-pilot-educator-review-package.md` (rev. 8, Part A, G.10) |
| A107 | **O7 owner review and confirmation sheet PREPARED (2026-12-09; documentation only; nothing selected, O7 pending).** `docs/audio-pilot-o7-review-sheet.md` lets the owner review the 28 pilot clips and the five proposed question lines on five **additional** areas only: grammar and sentence construction, spelling and orthography, Marathi terminology and word choice, age-appropriate language for ages 2 to 8, educational-language suitability within the owner's qualification. Every row shows the exact Marathi, the clip id or proposed-line reference, the existing approval (preserved, not asked again), the five areas, an overall O7 decision and a comments field; **every cell is Pending, nothing is pre-selected, no box is ticked.** All 28 language approvals and the five proposed-line wording approvals (A105) are preserved; no naturalness decision is re-asked; earlier points (age of "शोधून", "अंक" or "संख्या", numeral versus quantity, the Q10 sounds, sequencing, orthography, `retry.c`) are listed for attention only. The five proposed lines stay outside the manifest. After the owner responds I summarise the answers for confirmation before any file changes. **O7 stays pending; O3 stays open; production authorisation and recording approval are not given; Q11.3 NOT YET.** Manifest unchanged (28 pilot clips, 153 planned, 0 approved); no wording, id, mapping or code change; no ElevenLabs audio, specialist or artist contact, A3.4 or M5 | `docs/audio-pilot-o7-review-sheet.md`; `__tests__/audio/pilotO7Sheet.test.ts` |
| A108 | **O7 recorded: the owner's confirmation of the added areas is GIVEN (2026-12-10; owner-confirmed; documentation only).** In the O7 sheet the owner reviewed, row by row, the 28 pilot clips and the five proposed question lines on five additional areas (grammar and sentence construction, spelling and orthography, Marathi terminology and word choice, age-appropriate language for ages 2 to 8, educational-language suitability) and **approved all 33 rows in all five areas, with no revisions or corrections**; the rows with an attention point (2, 7, 19, 24, 25, P1, P2, P4, P5) were approved **as written**. The owner then confirmed the consolidated decisions and authorised recording them. **Gate 2 (owner confirmation of the added areas, decision A106) is now GIVEN** for the 28 clips and the five proposed lines; the former educator items E1 to E6 are settled for this pilot (no external review was required or held). **Preserved:** all 28 owner language approvals and the five proposed-line wording approvals (A105); no wording changed; nothing reset; the five proposed lines remain outside the manifest. **Unchanged and closed:** **production authorisation** (not given), **recording approval** (not given; no recording exists), O3 (intonation and pause design) open until actual recordings are heard, Q11.3 NOT YET. This is NOT recording approval: NO clip is approved for recording. Review log column "Owner added-areas confirmation" is `Approved` for all 28; script sheet revision 8, review package revision 9 (G.11), O7 sheet decisions recorded. Manifest unchanged (28 pilot clips, 153 planned, 0 approved); no mapping, code, id or audio change; no ElevenLabs audio, reviewer, specialist or artist contact, A3.4 or M5 | `docs/audio-pilot-o7-review-sheet.md` (section 8); `docs/audio-pilot-review-log.md`; `docs/audio-pilot-script-sheet.md` (rev. 8); `docs/audio-pilot-educator-review-package.md` (rev. 9, G.11) |
