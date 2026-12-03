# Handoff for a new session

Project: kids learning app, ages 2–8, Marathi first, one Expo (React Native, TypeScript) app with
several language packs. Branch: `ccr-d65178b3-2vrto8`. Repo: `ngandewa01/kids-app-Marathi-`.

## State
Milestones 0, 1 and 2 are **accepted** (M2 passed all 10 phone tests). Next is **Milestone 3: Lesson
Engine**. The product owner asked for an **execution plan first, no coding until approved**:
1. scope and objectives; 2. architecture and lesson flow; 3. exact files to create or modify;
4. how lessons and activities are defined with typed, validated content; 5. how lesson progress is
saved independently per child; 6. testing strategy; 7. Android and iOS verification steps;
8. risks, assumptions and decisions needing input. Reuse the foundation, preserve working features.
No games, rewards or advanced audio unless essential to the lesson engine.

## Read first
`docs/decisions.md` (what is approved, default, unconfirmed), `docs/architecture.md` (layers and
lint-enforced rules), `docs/data.md` (user.db, migrations, delete rules), `docs/IMPLEMENTATION_PLAN.md`.

## Existing pieces M3 should reuse
- `src/content/`: Zod schema (`schema.ts`, schemaVersion 1: categories with items), loader,
  `marathi.json` (swar 15, vyanjan 34, numbers, colors, fruits, vegetables, vehicles, birds,
  animals), Devanagari validator, language pack registry.
- `src/domain/`: `quiz.ts` (3-choice rounds, wrong tap removes a choice, stars from first-try
  answers), `progress.ts` (best stars per topic), `speech.ts` (letter, pause, word), `profile.ts`.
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

## Milestone 3 status (updated at the end of checkpoint C1)

M3 is split into checkpoints, each needing the product owner's approval. **C0** (content database
install spike) is approved and complete. **C1** (content and lesson domain) is approved and closed: see
`docs/MILESTONE_3_C1_REPORT.md`, which also proposes C2 (progress persistence).
**Do not start C2 without its own approval.** C3 is screens, C4 hardening.

New in C1: `content-src/` (authored JSON), `assets/content/content.mr-IN.db` (generated and committed;
`npm run content:build` / `content:check`), `src/data/content/` (installer and read-only access),
`src/content/curriculum*.ts`, the lesson engine in `src/domain/`, and `docs/content-authoring.md`,
`docs/content-db.md`, `docs/lessons.md`. Content is **not** wired into app start-up, and
`content.mr-IN.db` is a temporary developer-only marker in `scripts/assert-no-dev-tools.mjs` that
must be removed in C3.

Rules to keep: content and user data never share a table, connection or import; no emoji in learning
content; object lessons stay unavailable until artwork is approved (no read-only fallback); no
"audio pending" text for children; the C0 spike uses its own file `content.spike.db`.

**C2 (lesson progress persistence)** is closed: see `docs/MILESTONE_3_C2_REPORT.md` (it proposes C3, the lesson screens). **Do not start C3
without approval.** Progress rules and tables: `docs/data.md`. Migration 2 now runs on the real
`user.db` when the app starts.

**C3 (lesson screens and player)** is implemented and waiting for the owner's device check: see
`docs/MILESTONE_3_C3_REPORT.md` (it proposes C4). **Do not start C4 without approval.** Content is now wired into
app start-up (lazily, after the first screen); do not import the content code (`useContent`, schemas, the content
store) from any file the app evaluates at start-up, because a test guards it. **Do not mark any illustration
"approved" until the artwork lookup exists (C4).** All Marathi wording and content: `docs/review-needed.md`.
