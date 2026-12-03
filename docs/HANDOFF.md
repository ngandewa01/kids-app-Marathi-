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
  The recording brief is `docs/audio-recording-brief.md`. **A0 is implemented and was run on the owner's phone** (developer-only panel, guard prototype S1, tests), **the full report shows T7 3/3 valid, T8 3/3 valid and T9 only 2/3 valid with S1 (one recorded T9 pass was invalid; panel flaws fixed); one more valid T9 run (ideally three on the fixed build) is needed, and the owner has NOT yet explicitly confirmed the no-auto-resume gate** (not to be inferred from any status; evidence levels in `docs/MILESTONE_4_A0_REPORT.md`). **The A1 plan (`docs/MILESTONE_4_A1_PLAN.md`) is APPROVED as a design (ten decisions) but A1 is "planned, awaiting implementation approval"**: it needs (1) the owner's explicit A0 confirmation, then (2) the owner's explicit A1 authorisation. No A1 code exists. A0 was: developer-only, no lesson, curriculum, production-audio or M5 work. **A1 and later phases need separate approval**; after A0 the owner receives the full report and a go or no-go.

## Milestone 3 status (updated at the end of checkpoint C1)

M3 is split into checkpoints, each needing the product owner's approval. **C0** (content database
install spike) is approved and complete. **C1** (content and lesson domain) is approved and closed: see
`docs/MILESTONE_3_C1_REPORT.md`, which also proposes C2 (progress persistence).
**Do not start C2 without its own approval.** C3 is screens, C4 hardening.

New in C1: `content-src/` (authored JSON), `assets/content/content.mr-IN.db` (generated and committed;
`npm run content:build` / `content:check`), `src/data/content/` (installer and read-only access),
`src/content/curriculum*.ts`, the lesson engine in `src/domain/`, and `docs/content-authoring.md`,
`docs/content-db.md`, `docs/lessons.md`. (Since C3 the content is wired into app start-up, lazily; see below.)

Rules to keep: content and user data never share a table, connection or import; no emoji in learning
content; object lessons stay unavailable until artwork is approved (no read-only fallback); no
"audio pending" text for children; the C0 spike uses its own file `content.spike.db`.

**C2 (lesson progress persistence)** is closed: see `docs/MILESTONE_3_C2_REPORT.md` (it proposes C3, the lesson screens). **Do not start C3
without approval.** Progress rules and tables: `docs/data.md`. Migration 2 now runs on the real
`user.db` when the app starts.

**C3 (lesson screens and player)** is implemented and waiting for the owner's device check: see
`docs/MILESTONE_3_C3_REPORT.md` (it proposes C4). **C4 (technical hardening and M3 close-out) is implemented**: see `docs/MILESTONE_3_C4_REPORT.md` and
`docs/MILESTONE_3_CLOSEOUT.md`; the owner's first speed run is within budget; the other device steps (largest text, TalkBack, stars and colours, resume) and acceptance are still pending, so **C4 is not closed**. It added the artwork registry
(`src/ui/artwork/registry.ts`, empty), an accessibility pass, a parent-visible reason when lessons cannot open, a
developer-only speed panel, and removed the legacy content code. **Do not start M4 without the owner's approval.** Content is now wired into
app start-up (lazily, after the first screen); do not import the content code (`useContent`, schemas, the content
store) from any file the app evaluates at start-up, because a test guards it. **Only owner-approved artwork may be
added to the registry** (`docs/content-authoring.md`); none is approved yet. All Marathi wording and content: `docs/review-needed.md`.
