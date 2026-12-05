# Handoff for a new session

Project: kids learning app, ages 2–8, Marathi first, one Expo (React Native, TypeScript) app with
several language packs. Branch: `ccr-d65178b3-2vrto8`. Repo: `ngandewa01/kids-app-Marathi-`.

## State
Milestones 0, 1 and 2 are **accepted** (M2 passed all 10 phone tests). **Milestone 3 (Lesson Engine)** is
in its last checkpoint, C4 (see "Milestone 3 status" below). The original brief for M3 was an **execution plan first, no coding until approved**:
1. scope and objectives; 2. architecture and lesson flow; 3. exact files to create or modify;
4. how lessons and activities are defined with typed, validated content; 5. how lesson progress is
saved independently per child; 6. testing strategy; 7. Android and iOS verification steps;
8. risks, assumptions and decisions needing input. Reuse the foundation, preserve working features.
No games, rewards or advanced audio unless essential to the lesson engine.

## Read first
`docs/decisions.md` (what is approved, default, unconfirmed), `docs/architecture.md` (layers and
lint-enforced rules), `docs/data.md` (user.db, migrations, delete rules), `docs/IMPLEMENTATION_PLAN.md`.

## Existing pieces M3 should reuse
- `src/content/`: the curriculum schema and checks (`curriculumSchema.ts`, `curriculumChecks.ts`), the Devanagari
  validator and the language pack registry. The authored content is in `content-src/` (the old `marathi.json`,
  its schema and loader were removed in C4).
- `src/domain/`: the lesson engine and activities, `quiz.ts` (`shuffled`, `starsFor`), `progress.ts` (best stars
  per topic, no emoji), `profile.ts`.
- `src/data/`: `Database` wrapper with transactions, `migrate.ts` and numbered migrations
  (next is migration 2), repositories, zustand store. Child-owned tables must have `child_id`
  referencing `child_profiles` ON DELETE CASCADE and be listed in `CHILD_OWNED_TABLES`
  (a test enforces it).
- `src/ui/`: tokens, `AppText`, `Button`, `Card`, `Screen`, `Avatar`, loading/empty/error states.
- Tests: `npm run check`; DB tests use `test-support/testDatabase.ts` (Node `node:sqlite`).
- Builds: GitHub Actions (`ci.yml` checks; `android-apk.yml` release APK). Native Android builds
  only work reliably on GitHub, not in the sandbox. `npm run check:bundle` guards dev tools.

## Decisions already made (do not reopen)
One app, multiple language packs; hand-written SQL, no ORM; typed i18n, no i18next; Rive optional
(Lottie and simple animation first); `content.db` is deferred to **this** milestone
("curriculum and lesson-engine"); no cloud sync, sign-in, analytics, ads or subscriptions.

## Known issues to raise in the plan
- Content items use **emoji** for most categories; the owner said earlier: no emoji, use images.
  Needs a decision (placeholder images vs emoji for now).
- Audio is a separate later milestone (M4); speech is currently planned as a simple stand-in.
- Interface wording needs native-speaker review; no compliance review; no budget phone test.

## Roadmap (owner-confirmed; keep identical in `IMPLEMENTATION_PLAN.md`)

M0 compatibility spikes, M1 foundation, M2 profiles and parent shell, M3 content and lesson engine (C0 to C4) are the
first four. Then: **M4 Audio and narration; M5 Characters, artwork and visual experience; M6 Games, tracing and
rewards; M7 Parent dashboard and monetization; M8 QA, performance and privacy; M9 Beta and public launch.** There is
no M10. Marathi curriculum breadth grows alongside M4 to M6; parent-facing download management is M7; offline
delivery, installation, recovery and reliability validation are M8; additional language packs are post-launch
expansion. None of these may delay the core app.

Characters (agreed roles): Gajju, friendly blue baby elephant, main learning companion; Mithu, small blue bird,
Gajju's helper; Chintu, human boy; Gauri, human girl. Profiles use selectable illustrated avatars, never photos
(delivered in M5). The visual direction is `docs/VISUAL_DIRECTION.md`; the mockup is a concept reference only
(`docs/visual-reference/`). Model sheets, artwork and the visual redesign are **M5**, not C4.

## Where things stand (verified at the start of the M4 planning session)

- **Milestone 3 is ACCEPTED** (owner, 2026-12-03); C4 is closed. See `docs/MILESTONE_3_CLOSEOUT.md` section 7 for exactly which device results were reported
  and which checks were accepted by the owner without separate results. Open gaps: iOS, low-end phone, unreviewed Marathi.
- **Milestone 4 (audio and narration) is only planned**: `docs/MILESTONE_4_PLAN.md`. Approved: D1 (adult artists), D3 (no autoplay, separate controls),
  D4 (per-child settings in `child_settings`, no migration), D5 (duck, silent switch, **never auto-resume**), D6 (effects channel and setting kept, no production effects
  in M4), D8 (no volume slider), D9 (masters outside the repo; `docs/audio-handover.md`), D11 (phases A0 to A4), D12 (pilot, about 30 clips, no letters). Deferred: D2
  (letters wait for a qualified Marathi educator; `docs/audio-pronunciation-review.md`) and D7 (to M6). The A0 plan (`docs/MILESTONE_4_A0_PLAN.md`) is **approved**, and authorised now that M3 is accepted (S1 to S3 allowed; S4 and S5 need separate approval; 3 of 3 no-resume tests are mandatory).
  **Mandatory:** audio must never resume automatically; if `expo-audio` does, the manager must prevent it or A0 reports the limitation and an alternative.
  The recording brief is `docs/audio-recording-brief.md`. **A0 is implemented and was run on the owner's phone** (developer-only panel, guard prototype S1, tests), **the owner ACCEPTED A0 on 2026-12-03 with T7 3/3 valid, T8 3/3 valid and T9 2 valid plus one invalid run (S1; the owner's words are in `docs/decisions.md` A65), and authorised A1 implementation only** (not to be inferred from any status; evidence levels in `docs/MILESTONE_4_A0_REPORT.md`). **A1 (audio asset tooling and manifest) is ACCEPTED AND CLOSED by the owner (2026-12-03; commits 1e3f7b9, 313834b, 5ef9e3f, 119362b)** (`docs/MILESTONE_4_A1_REPORT.md`, including the final acceptance audit; usage in `docs/audio-authoring.md`; **approved plan: `docs/MILESTONE_4_A1_PLAN.md` revision 3, commit `ee7157a`**; implementation commit `1e3f7b9`; production gate (report section 9): an EAS build whose profile is not `development` or `preview` is a release build and its `eas-build-post-install` hook fails until every release-required asset is approved (hook name documented in Expo's docs source; **not yet seen running in a real EAS build**); the Android APK workflow has `build_kind` test or release and the release kind cannot skip the gate (demonstrated failing on GitHub); ordinary and test builds are unaffected; **no branch protection or tag rules exist yet**, owner setup listed in report 9.3): typed manifest, asset ids and revisions, `audio-src/`, metadata-only seeding of 136 planned assets (no recording, no approval, no letters), 21-rule `audio:check`, `audio:promote` (never grants approval), deterministic registry, CI checks and a bundle guard. **No production or placeholder recording exists; nothing is approved; no device testing applies to A1.** **A2 has NOT started.** **The A2 plan (`docs/MILESTONE_4_A2_PLAN.md`, revision 2) is APPROVED AS A DESIGN (seven decisions, 2026-12-03) and the owner AUTHORISED A2 IMPLEMENTATION on 2026-12-03 (A79). **A3 (lesson integration) is IMPLEMENTED and ACCEPTED BY THE OWNER (2026-12-04, A92; gaps carried forward in its report; bundle ceiling 75 KB, A93). **The A0 prototype code was removed on 2026-12-04 (A94): panel, `audioA0/` helpers and their tests; the seven tone files (shared with the A2 and A3 panels), the bundle-guard markers and all A0 documents are kept; the code remains in git history (last present at `3b60602`)**; three device reports were read** (`docs/MILESTONE_4_A3_REPORT.md`; plan `docs/MILESTONE_4_A3_PLAN.md` revision 3; authorised 2026-12-03, A87). Built: the pure step-to-clip mapping, deterministic Gajju rotation, one speaker button per step (56 dp, only for playable clips), answer reactions observed from the lesson's state, automatic narration (off by default), no audio code loaded while no clip is approved, a developer panel with tones standing in for the 28 pilot ids, and the INV-1 tests (parity across eleven audio conditions with fault injection, 15 comparator mutation checks and four deliberate breakages of the real code, all caught). **A3.3 OWNER WORDING CONSOLIDATED 2026-12-05 (A97): the owner selected the Marathi wording of all 28 pilot clips (sheet revision 3; wording decisions only, NOT recording approvals); educator review, native-speaker review and recording approval are all PENDING; four picture-finding variations approved as an approach, so a PROPOSED 31-clip pilot while the manifest and lesson mapping stay at 28 (153 assets) until separately authorised (id scheme and migration proposed in sheet 3.1.1; nothing changed); open educator questions include `correct.c` "एकदम" containing "एक".** **A3.3 PILOT SCRIPT REVIEW package built 2026-12-05 (A96): `docs/audio-pilot-script-sheet.md` revision 2 (28 clips, all DRAFT / UNAPPROVED) and `docs/audio-pilot-review-log.md` (educator, native speaker, owner; all Not reviewed); milestones renumbered: A3.3 script review, A3.4 casting and contracts (NOT started); no reviewer has acted yet; the next step is the reviewers' decisions, then the owner's authorisation of A3.4.** **A3.2 manifest edit DONE 2026-12-05 (A95): 153 planned assets, 0 approved, 28 required in the pilot profile, `pick-answer` held (release only).** **Still NOT authorised and NOT done:** (the earlier note said the manifest was unchanged at 136; that was before A3.2), any recording or import of production audio (none exists), contracts, curriculum changes, M5. The 28-clip pilot (12 existing planned + 16 new; `pick-answer` held) is the approved target. Reviewer roles: a qualified Marathi language educator, a native Marathi speaker, the owner's final approval; voice-artist research allowed (`docs/audio-voice-artist-sourcing.md`; names stay out of the repository). **First device report (owner, 2026-12-04):** buttons and tones work; one real defect found (a stale status from the previous clip cut the next step's opening tone, ~2 of 45 requests) and fixed in `expoEngine` (a 60 ms settle window; not yet re-checked on the phone; touches code accepted in A2, so a quick re-run of T7 to T9 is advisable); answer reactions not yet heard on the device. **Second device report (same session, old build):** one more false interruption and a false UNREQUESTED 11 ms after a step-change stop; second fix in `expoEngine` (the 60 ms window also applies after a clear; watchdog skips it; A90). **Third report (new build, 834d99d): interruptions 0, unrequested 0, failures 0; no false alarm in about 22 step changes; welcome tones heard; right-answer reactions and the completion step still unheard (A91).** **Findings to remember:** in the pilot, answer options come from the whole category, so a wrong tap on a word that is not one of the ten pilot words plays only the reaction; the normal JS bundle grew +53.5 KB in A3 (cumulative +71.7 KB since A1; the originally proposed 60 KB cap was exceeded by 11.7 KB and **the owner approved a hard ceiling of 75 KB on 2026-12-04, A93**: a ceiling, not a target; going above it needs investigation and explicit owner approval; about 3.3 KB of headroom; `expo-audio`'s JavaScript now reaches the normal bundle). The PILOT SCRIPT SHEET (`docs/audio-pilot-script-sheet.md`) is wording only, nothing approved. **A2 is ACCEPTED by the owner (2026-12-03, "A2 is formally ACCEPTED"; the earlier "passed with deferred checks" is superseded)** (`docs/MILESTONE_4_A2_REPORT.md`): audio manager, the single `expo-audio` adapter, per-child sound settings in `child_settings` (no migration), the Sound screen (hidden until an approved clip exists; developer builds reach it only through the A2 panel), `SpeakerButton` (not on lesson screens), lint rules and a developer panel (`AUDIO_A2_PANEL`). **Device results so far (owner's A2 panel report, Android 36, read by me, every run checked against its log): T7, T8, T9 are each 3 of 3 valid with strategy S1 on the production manager, so the mandatory no-resume requirement is MET. T16 is 3 of 3 PASS (with the caveat that no clip was replaced mid-play; a stronger T16b is proposed, awaiting the owner), T17 focus is YES (by ear), and a child switch was silent on the device. **Per-child independence was VERIFIED on the device by the owner (Child 1 Narration OFF, Child 2 ON, persisted after restart, silent switching). Remaining gaps, NOT verified:** the start-up and first Learn tap timing check (deferred), T16b (replace a clip mid-play), and headphone/Bluetooth if hardware exists; iOS unverified.** The owner runs them with the developer APK (GitHub run `47172174690`, artifact `kids-learning-test-apk`, commit `c573dcb`; steps in the A2 report section 5). A3, recordings, letters, lesson integration, curriculum and M5 stay unauthorised. Mandatory A2 requirements R1 to R8 are in plan section 0.1; unresolved risks U1 to U12 in section 12 (notably late events from replaced sources, how the hidden Sound screen is verified on a phone, headphones, iOS). Open owner tasks: GitHub default-branch protection and `v*`/`release-*` tag rules; confirm the EAS hook on the first production build. 