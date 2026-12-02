# Implementation plan

Status: **approved** (Milestone 0 in progress). Work proceeds one milestone at a time. After each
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
| 2 | Profiles, parent gate, parent shell | M | 1–2 weeks |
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
2. One multi-language app, or a separate app per language. **Decided: both.** The same codebase
   builds a universal app and per-language apps (see "App variants" below).
3. Expo/EAS, Apple Developer and Google Play accounts, and their owner. **Decided: the product
   owner will own all three accounts.** (Setting them up is a task for the owner; see
   "Account setup" below.)
4. Final app name, bundle IDs, icon, and character names and model sheets.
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

## Account setup (owner's tasks, decided)

The product owner owns the Expo, Google Play and Apple Developer accounts. Things to check when
setting them up, none of which blocks Milestones 1 to 3:

- **Expo**: an account is needed for EAS cloud builds and for the app's project ID. The free
  plan may queue builds; paid plans change that. Confirm current terms on Expo's site.
- **Google Play Console**: a one-time registration fee. Google's rules for new accounts, including
  testing requirements before a first production release, change over time, so check the current
  Play Console requirements before planning a release date.
- **Apple Developer Program**: an annual fee. An organisation account (rather than an individual
  one) needs a D-U-N-S number, which can take time to obtain.
- **Child-directed apps**: both stores have extra rules for apps aimed at children (Google Play
  Families policy, Apple Kids Category). These are flagged for qualified review.
- Store listings, privacy policy and data-safety forms are the owner's responsibility, with legal
  review where required.

## App variants (decided: universal app and per-language apps, from one codebase)

Languages are independent **language packs** (`content-packs/<lang>/`: curriculum, strings, audio
manifest, credits). An **app variant** is a small configuration that chooses which packs an app
contains and how it is identified.

| Variant | Packs included | Language switcher | Identity |
|---|---|---|---|
| `universal` | all available packs | shown | one store listing, one bundle ID |
| `mr`, `hi`, `en`, … | one pack | hidden | own name, icon, bundle ID and store listing |

How it works:
- A variant is chosen at build time with `APP_VARIANT` (for example `APP_VARIANT=mr`). `app.config.ts`
  reads it to set the app name, icon, bundle ID and Android package.
- The language packs bundled into the app come from the variant, so a per-language app contains
  only its own text, images and audio.
- The universal app can fetch additional language packs as downloadable content (Milestone 12).
  Until then it bundles every pack it ships with.
- Shared code never mentions a language: the engine, design system, characters and games are the
  same in every variant.
- EAS build profiles and the GitHub Actions workflow take the variant as a parameter, so each
  variant builds with one command.

Consequences to plan for:
- **Separate progress.** Apps with different bundle IDs have separate storage. A child using the
  universal app and a per-language app would have two separate histories. Backup and sync are
  deferred, so this stays a known limitation.
- **More store work.** Every variant is its own store listing, with its own review, privacy and
  data-safety forms, screenshots and updates. Each added language app multiplies that work.
- **Build time and cost** grow with the number of variants. Build only the variant that changed.
- **Bundle IDs and package names** must be fixed per variant before the first release, because
  they cannot be changed afterwards. This depends on open decision 4 (final names).
- **First targets:** `mr` (Marathi app) and `universal` (initially containing only Marathi), so
  the variant mechanism is proven from the start.

Added to Milestone 1: the variant configuration, `app.config.ts`, language-pack loading by
variant, and a CI build matrix.
