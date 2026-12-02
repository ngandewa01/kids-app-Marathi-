# Marathi Kids Learning

A colourful, offline-first learning app for children aged 2–8, starting with Marathi.
Built as one shared learning platform with separate language apps, following the
product plan ("Marathi Kids Learning — Product Plan", Version 1.0).

## Stack (from the plan)

- React Native + Expo SDK 58 + TypeScript (Android and iOS from one codebase)
- Expo Router for navigation (`src/app/`)
- React Native Reanimated for motion
- SQLite (`expo-sqlite`) for offline profile, stars and settings
- Zustand for app state, Zod for content validation
- Expo Speech for voice; Lottie and Rive are planned for character animation

## Run it

```sh
npm install
npx expo start          # then open in Expo Go, or a development build
npm run check           # typecheck + tests
npx expo export --platform android   # bundle check (also ios)
```

Development builds for real devices use EAS (`eas build`); see Expo's docs.

## Project layout

```
src/app/            screens (Expo Router): index, welcome, profile, home,
                    category/[id], learn/[id], quiz/[id], rewards, parent
src/components/     KidButton, Stars, LetterCard, ParentGate
src/content/        schema.ts (Zod), load.ts, marathi.json (Marathi content)
src/engine/         quiz.ts, progress.ts, speech.ts — pure rules, unit-tested
src/storage/db.ts   SQLite: profile, best stars, settings
src/state/store.ts  Zustand store
src/audio/speak.ts  speaks a letter, a pause, then its word
__tests__/          content, quiz, stars, badges, speech tests
```

## Content

Each language is one content file, checked against `src/content/schema.ts` when it loads.
The Marathi file has the चार्ट alphabet (स्वर 15, व्यंजने 34), numbers, colours, fruits,
vegetables, vehicles, birds and animals. To add a language, add a content file that passes
the schema and a language entry in `src/content/load.ts`.

## Status

Built:
- Start flow: welcome, child profile (name and age), home with continue card and topic tiles
- Learning: topic page, learn (swipe cards, tap to hear), quiz (retry without penalty, stars)
- Rewards: badge and stars per topic
- Parent area behind a grown-up check: progress, sound and voice switches, long-press reset
- Offline storage and validated content

Not built yet (from the plan):
- 3D characters (Gajju, Chintu, Gauri, Mithu) and their animations (Rive, Lottie)
- Tracing, matching, drag-and-drop and other activity types
- Recorded voices (currently the phone's text-to-speech)
- Premium, advertising, and store listing work
- Full child-privacy and store compliance review

## Decisions still open (from the plan)

- Final product and brand name, app icon, and bundle identifiers (currently
  `com.kidslearning.marathi`)
- Final character names and approved model sheets
- Colours, typography and design tokens (current values are placeholders in `src/theme`)
- Lesson counts and curriculum mapping by age
- Voice artists and pronunciation review
- Free versus premium boundaries, and advertising
- Minimum Android and iOS versions

## Notes

- The Marathi wording and example words come from the chart and need a native speaker
  and an early-childhood teacher to review.
- Parental gate: a simple sum check. It keeps children out of the parent area; it is not a
  security lock.
