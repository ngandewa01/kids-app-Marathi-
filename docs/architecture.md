# Architecture

One application, built with Expo (React Native, TypeScript), supporting several language packs.

## Layers and the rules between them

```
app (screens)  ->  features  ->  domain
      \                \
       ui  ---------->  i18n  ->  content
data   (user.db, Milestone 2)            audio  (from Milestone 4)
```

| Layer | Folder | May use | May not use |
|---|---|---|---|
| Screens and navigation | `src/app` | everything below | |
| Features | `src/features` (from Milestone 2) | ui, domain, i18n, content, data, audio | |
| UI | `src/ui` | i18n, content types | features, data, screens |
| Domain rules | `src/domain` | content types | React, React Native, Expo, ui, data, audio, features, screens |
| Content | `src/content` | | ui, features, screens |
| Localization | `src/i18n` | content | ui, features, data, screens |
| Data | `src/data` | domain, content, i18n | ui, features, screens |
| Developer tools | `src/dev` | anything | (never imported by product code) |

Inside `src/data`, the content-database code (`src/data/content/`) and the user-data code
(`repositories/`, `migrations/`, `migrate.ts`, `store.ts`, `openUserDatabase.ts`) may not import each
other. That keeps content (read-only, replaced as a whole) apart from profiles and progress.

These rules are enforced by `eslint.config.js` and tested in `__tests__/architecture`. A wrong-way
import fails `npm run lint`.

## Folders (after Milestone 3, checkpoint C1)

```
src/app/            routes only: (child)/, (parent)/ (behind the grown-up check), +not-found, spikes (developer only)
src/ui/             theme/tokens, typography/, components/ (incl. ItemVisual), states/, ErrorBoundary
src/features/       lessons/: lesson list and player screens, their logic, and the start-up content loader
src/domain/         quiz, progress, speech, profile rules; lesson engine: lessonFlow, lessonRun,
                    lessonAvailability, activities/ (pure TypeScript, tested)
src/data/           user.db: database wrapper, migration runner, migrations (1 profiles, 2 lesson progress),
                    repositories, lessonRunner (when progress is saved), store
src/data/content/   content database: installer, read-only access, curriculum repository, content store
src/content/        legacy content schema (kept until C4), curriculum schema and checks, Devanagari check,
                    language pack registry
src/i18n/           typed language files (packs/), translate(), useStrings()
src/dev/spikes/     Milestone 0 and C0 compatibility checks; kept out of normal builds (see below)
content-src/        authored curriculum JSON: shared/ (flows) and one folder per language
assets/content/     GENERATED content databases (committed; checked against content-src in CI)
scripts/            content-db/ (builder, dump, quality checks), build and check commands
```

## Localization

- One typed file per language in `src/i18n/packs/`. `mr-IN.ts` defines the shape; every other
  language must provide the same keys, or the project does not compile.
- `useStrings()` gives `t('common.back')`. A missing key falls back to Marathi, then to the key
  itself, so a gap is visible.
- The language registry (`src/content/packs.ts`) says which languages exist and which have
  learning content. English currently has interface text only, to prove the mechanism.
- The chosen language is saved in `user.db` (see `docs/data.md`) and applied when the app starts.
  It is a parent setting, changed in the parent area.

## Design base

`src/ui/theme/tokens.ts` holds colours, spacing, type sizes and the minimum tap size (56 dp). The
colours are placeholders: the palette is not approved. `AppText` uses the bundled Noto Sans
Devanagari (regular and bold) and respects the phone's text size up to 1.4 times.

## Errors, loading and empty states

`ErrorBoundary` wraps the app and shows a calm retry screen if a screen throws. `LoadingState`,
`EmptyState` and `ErrorState` are the shared screens for those situations. Errors are logged to the
developer console only; nothing is sent anywhere.

## Quality checks

`npm run check` runs the type check, lint (including the layer rules), formatting and all tests.
CI repeats these and also bundles for Android and iOS and generates the iOS project.

## Developer tools are not in normal builds

The route `src/app/spikes/index.tsx` loads the developer screen only inside
`if (process.env.EXPO_PUBLIC_ENABLE_SPIKES === '1')`. When the variable is not set, the bundler
removes that block, so the developer screen, its code and the 2.6 MB test animation are not in the
app. `npm run check:bundle` (run in CI after the Android bundle) fails if they are.

## Parent area

`src/app/(parent)/_layout.tsx` shows the grown-up check for every screen in the group, including
a direct link to one screen. The area locks again when the app goes to the background or the parent
leaves it. The check is a sum with three answers. It keeps children out; it is not a security lock.
