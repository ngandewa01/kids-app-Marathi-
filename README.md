# Kids learning app

A children's learning app for ages 2–8, Marathi first, built with Expo (React Native,
TypeScript) for Android and iOS. One application supports several language packs.

Status: Milestones 0 and 1 are accepted. **Milestone 2 (profiles, saved settings, parent area,
`user.db`) is implemented and awaiting review.** See `docs/IMPLEMENTATION_PLAN.md`, `docs/decisions.md`, `docs/architecture.md`, `docs/data.md` and
`docs/MILESTONE_0_REPORT.md`. There are no lessons or games yet.

## Commands

```sh
npm ci                  # install exactly what package-lock.json says
npm run check           # type check + lint + formatting check + all tests
npm run typecheck       # TypeScript only
npm run lint            # ESLint, including the layer rules
npm run format          # format with Prettier (format:check only checks)
npm test                # Jest tests
npm run validate:content   # content and Devanagari checks only
npm run export:android  # bundle for Android (proves it builds)
npm run check:bundle    # after an export: fails if developer tools are in a normal bundle
npm run export:ios      # bundle for iOS
npx expo start          # development server (needs a development build on the phone)
```

## Builds

- **CI** (`.github/workflows/ci.yml`) runs all checks on every push, plus both bundles and an iOS
  project generation check.
- **Android APK** (`.github/workflows/android-apk.yml`) builds an arm64 release APK when app files
  change. Run it by hand from the Actions tab to tick "include developer tools" (the Milestone 0
  checks screen) or "development client".
- iOS native builds are not set up here: they need EAS or a Mac, and developer accounts that are
  not yet confirmed. `eas.json` has development, preview and production profiles but no account or
  project details.

## Layout

```
src/app/        screens and navigation (Expo Router)
src/ui/         design tokens, text, buttons, cards, state screens, error boundary
src/domain/     pure rules: quiz, progress, speech, child profiles
src/data/       user.db: migrations, repositories, store (hand-written SQL)
src/content/    content schema, Devanagari check, language pack registry, Marathi content
src/i18n/       typed language files and the translate function
src/dev/        developer-only Milestone 0 checks
docs/           plan, decisions, architecture, milestone reports
```

Layer rules (for example, `domain` may not import React Native) are enforced by lint.

## Placeholders

The app name, colours, bundle identifiers (`com.kidslearning.marathi`), icons and all character
artwork are placeholders. Marathi and English interface text are working drafts that need review by
a native speaker.
