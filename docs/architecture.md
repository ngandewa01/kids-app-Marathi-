# Architecture

One application, built with Expo (React Native, TypeScript), supporting several language packs.

## Layers and the rules between them

```
app (screens)  ->  features  ->  domain
      \                \
       ui  ---------->  i18n  ->  content
data   (database, from Milestone 2)      audio  (from Milestone 4)
```

| Layer | Folder | May use | May not use |
|---|---|---|---|
| Screens and navigation | `src/app` | everything below | |
| Features | `src/features` (from Milestone 2) | ui, domain, i18n, content, data, audio | |
| UI | `src/ui` | i18n, content types | features, data, screens |
| Domain rules | `src/domain` | content types | React, React Native, Expo, ui, data, audio, features, screens |
| Content | `src/content` | | ui, features, screens |
| Localization | `src/i18n` | content | ui, features, data, screens |
| Developer tools | `src/dev` | anything | (never imported by product code) |

These rules are enforced by `eslint.config.js` and tested in `__tests__/architecture`. A wrong-way
import fails `npm run lint`.

## Folders in Milestone 1

```
src/app/            routes only: (child)/, (parent)/, +not-found, spikes (developer only)
src/ui/             theme/tokens, typography/, components/, states/, ErrorBoundary
src/domain/         quiz, progress and speech rules (pure TypeScript, tested)
src/content/        schema (Zod), Devanagari check, language pack registry, Marathi content file
src/i18n/           typed language files (packs/), translate(), useStrings()
src/dev/spikes/     Milestone 0 compatibility checks; removed or kept out of releases later
```

## Localization

- One typed file per language in `src/i18n/packs/`. `mr-IN.ts` defines the shape; every other
  language must provide the same keys, or the project does not compile.
- `useStrings()` gives `t('common.back')`. A missing key falls back to Marathi, then to the key
  itself, so a gap is visible.
- The language registry (`src/content/packs.ts`) says which languages exist and which have
  learning content. English currently has interface text only, to prove the mechanism.
- The chosen language is held in memory. Saving it on the device comes with the data layer
  (Milestone 2).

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
