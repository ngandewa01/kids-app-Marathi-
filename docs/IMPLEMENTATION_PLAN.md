# Implementation plan

Status: **approved** (Milestones 0 and 1 accepted; Milestone 2 implemented and awaiting review). Work proceeds one milestone at a time. After each
milestone: what was built, files changed, test and build results, remaining issues, and the
recommended next milestone, then stop for approval.

## Architecture

Layers, with one-way dependencies: UI → features → domain ← data / content / audio.

- **Domain** (plain TypeScript, no React): lesson engine (the 8-step flow), activity engine, game
  rules, reward rules, age-band tags. Fully unit-tested.
- **Data**: SQLite behind repository interfaces, versioned migrations, foreign keys, indexes,
  transactions.
- **Content packs**: each language is a folder (curriculum, strings, audio manifest) validated by
  Zod. The engine contains no Marathi text.
- **Audio**: an `AudioManager` with stable IDs (for example `mr.swar.a.word`), separate narrator,
  Gajju and sound-effect channels, and a manifest that says whether each clip is recorded or a
  placeholder.
- **Characters**: a `<Character id state />` component with swappable renderers (placeholder now,
  Rive and Lottie later).
- **State**: Zustand for session and UI only. SQLite is the source of truth.

Design choices:
1. Two databases: a read-only content database (replaceable when content updates) and a user
   database (profiles, progress). Progress refers to content by stable text IDs.
2. Placeholders are visible and reported: anything without approved art or audio is clearly
   labelled, and a report lists what is missing.
3. Safety by design: no analytics, no network calls in lessons, a gate on external links, no
   personal data in logs.

## Folder structure

```
src/app/            routes only: (onboarding) (child) (parent)
src/ui/             design tokens, primitives, shared components
src/features/       home, lessons, games, rewards, profiles, parent, creativity
src/domain/         entities, lesson engine, activities, games, rewards
src/data/           sqlite, migrations, repositories
src/content/        schemas, loaders, pack validation
src/audio/          AudioManager, manifest, voices
src/characters/     Character component + renderers
src/i18n/  src/platform/  src/state/
content-packs/mr-IN/   curriculum, strings, audio manifest, credits
e2e/ (Maestro)   docs/   scripts/ (validate-content, audio-report)
```

## Milestones

Estimates are rough, for one engineer, and exclude waiting on art, audio and reviews.

| # | Milestone | Complexity | Rough time |
|---|---|---|---|
| 0 | Compatibility spikes: Rive, Lottie, audio, Devanagari rendering, budget-phone baseline | S–M | 3–5 days |
| 1 | Foundation: restructure, design tokens, i18n, navigation shell, error states, migrations, CI | M | 1–2 weeks |
| 2 | Profiles, saved settings, parent gate and shell, `user.db` and migrations (`content.db` deferred to 3) | M | 1–2 weeks |
| 3 | Content and lesson engine | L | 2–3 weeks |
| 4 | Audio system | M | 1–2 weeks |
| 5 | Characters and animation layer | M–L | 1–3 weeks |
| 6 | Home screen and bottom navigation | M | 1–2 weeks |
| 7 | Game engine, first 3 games, then the other 7 | L, then XL | 3–4 weeks, then 5–8 |
| 8 | Rewards | M | 1–2 weeks |
| 9 | Parent dashboard complete | M | 1–2 weeks |
| 10 | Marathi curriculum breadth | XL (content-bound) | depends on content |
| 11 | Other categories and creativity | XL (content-bound) | weeks to months |
| 12 | Offline content packs and downloads | M | 1–2 weeks |
| 13 | Hardening: accessibility, performance, Maestro, compliance preparation | M | 2 weeks |
| 14 | Monetization (deferred until approved), then release | — | — |

## Risks

- **Rive**: two packages (`rive-react-native` 9.8, older and loose peers; `@rive-app/react-native`
  0.5, pre-1.0, needs Nitro modules). Neither verified against React Native 0.88. Milestone 0
  tests on a real device build.
- **Devanagari rendering** on low-end Android: conjuncts and matras need a bundled font and
  device tests.
- **Audio production** is on the critical path (voice artist, quality, review). Phone
  text-to-speech varies and may lack Marathi voices.
- **Character art pipeline** and **app size**: needs downloadable content packs.
- **New SDK**: Expo 58, React 19.3 and TypeScript 6 are new; some libraries may lag.
- **iOS** builds need EAS or a Mac. CI builds Android on GitHub Actions.
- **Legal and policy, for qualified review (no compliance is claimed)**: India's Digital Personal
  Data Protection Act 2023 (children's data, parental consent), Google Play Families policy,
  Apple Kids Category, and COPPA if distributed in the US.

## Open decisions

1. Reuse the Expo shell and pure rule code, or discard everything. (Recommended: reuse.)
2. One multi-language app, or a separate app per language. **Decided: one application supporting
   multiple language packs.** Separate per-language apps are not approved at this stage.
3. Expo/EAS, Apple Developer and Google Play accounts, and their owner. **Unconfirmed.**
4. Final app name, bundle IDs, icon, and character names and model sheets. **Unconfirmed:** the
   current name and `com.kidslearning.marathi` are placeholders.
5. Animation approach: Rive, Lottie or images (decided after Milestone 0).
6. Narrator and Gajju voice casting, scripts, recording standard.
7. Lesson counts, order per age band, and any school-board alignment.
8. Free versus premium boundaries and pricing (deferred).
9. Which games come first.
10. Reward items (accessories, environments).
11. Minimum Android and iOS versions; tablet support.
12. Hosting for downloadable content.
13. Crash reporting: none, or a privacy-reviewed option.
14. Privacy policy, terms and support contact: who writes them.
15. Parent dashboard: definition of "learning time" and data retention.

## Decisions recorded after the Milestone 1 clarifications

See `docs/decisions.md` for the authoritative list. In short:

- One application with multiple language packs. Separate language apps, and build "variants" for
  them, are **not** part of the plan. The architecture keeps language packs independent, so a
  separate app per language could still be added later if it is approved.
- Hand-written SQL with a migration runner; no ORM.
- Typed language files and a simple localization layer; no `i18next`.
- Rive stays optional; placeholders and lightweight animation first.
- Minimum OS versions stay at the SDK defaults (Android 7.0, iOS 16.4) unless changed.
- Account ownership, app name and bundle identifiers are **unconfirmed**.

Milestone 1 scope as approved: dev-client and EAS profiles, project structure, design tokens and
typography, typed localization, error and loading states, lint and formatting, CI checks. The
database, profiles, parent area, lessons, audio, characters and Home screen belong to later
milestones.
