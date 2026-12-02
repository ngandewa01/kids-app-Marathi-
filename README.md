# Kids Learning App for Indian States (Android)

One codebase builds a separate Android app for each language. Every app has the
same learning content and games, in its own language, with its own name, theme
colors, and package. Each app lists the states where its language is used.

| App (flavor) | Language | States / regions | Package |
|---|---|---|---|
| `hindi` | Hindi (`hi-IN`) | UP, Bihar, MP, Rajasthan, Haryana, Delhi, Jharkhand, Chhattisgarh, Uttarakhand, Himachal | `com.kidsapp.hindi` |
| `marathi` | Marathi (`mr-IN`) | Maharashtra | `com.kidsapp.marathi` |
| `bengali` | Bengali (`bn-IN`) | West Bengal, Tripura | `com.kidsapp.bengali` |
| `telugu` | Telugu (`te-IN`) | Andhra Pradesh, Telangana | `com.kidsapp.telugu` |
| `tamil` | Tamil (`ta-IN`) | Tamil Nadu, Puducherry | `com.kidsapp.tamil` |
| `kannada` | Kannada (`kn-IN`) | Karnataka | `com.kidsapp.kannada` |
| `malayalam` | Malayalam (`ml-IN`) | Kerala, Lakshadweep | `com.kidsapp.malayalam` |
| `gujarati` | Gujarati (`gu-IN`) | Gujarat | `com.kidsapp.gujarati` |
| `punjabi` | Punjabi (`pa-IN`) | Punjab, Chandigarh | `com.kidsapp.punjabi` |
| `odia` | Odia (`or-IN`) | Odisha | `com.kidsapp.odia` |
| `english` | English (`en-IN`) | All India | `com.kidsapp.english` |

Rule: **one app per language.** Two apps cannot share a language. The build checks this.

## What the app does

- **Home:** colorful topic tiles that slide in one by one, each with 0–3 stars, plus a
  total-star badge (🌱 🥉 🥈 🥇).
- **Learn:** swipe through the cards. Each card scales as it moves and says its name aloud.
- **Quiz:** pick the right name for a picture. A wrong tap fades that option and the child
  tries again. A right answer brings confetti and a chime, then the next question.
  Stars are earned for first-try answers.
- **Trace:** draw over a faint letter or digit, with a spoken name. Offered only for topics
  with symbols (letters and numbers).
- **Settings (⚙️):** sound and voice switches. Progress is reset only by a long press, so a
  child cannot do it by accident.
- Progress is saved on the device. Nothing is sent anywhere.

## Repository layout

```
apps.json                 the apps: language, states, theme colors
content/items.json        shared content: topics and item ids (no text)
locales/<lang>.json       all text for one language: UI, topic titles, item names
scripts/lib.js            validation and build helpers (shared by both builds)
scripts/build.js          web build -> dist/<app>/  (PWA, for a browser preview)
scripts/build-android.js  Android inputs -> android/app/src/<app>/{assets,res}
android/core/             pure Kotlin: quiz engine, stars, progress, badges (tested on JVM)
android/app/              Android app: Jetpack Compose UI, 11 product flavors
src/                      web version of the same app (plain HTML/JS)
```

The Android app reads `content.json` and `strings.xml` from each flavor, so the
language data comes from the same `locales/` and `content/` files as the web build.

## Build steps

0. Install the Android SDK once per machine (safe to run again):
   ```sh
   bash scripts/setup-android.sh
   export ANDROID_HOME=/opt/android-sdk
   ```
   In a cloud session, the environment setup script runs this automatically when the repo is present.

1. Generate the Android inputs (run after any change to `locales/`, `content/`, or `apps.json`):
   ```sh
   npm run android:assets
   ```
2. Test the core logic (runs without the Android SDK):
   ```sh
   cd android/core && ./gradlew test
   ```
3. Build an app in Android Studio: open `android/app`, choose a build variant such as
   `marathiDebug`, and run. From the command line:
   ```sh
   cd android/app && ./gradlew :app:assembleMarathiDebug
   ```
   Each language has its own variant: `hindiRelease`, `teluguRelease`, and so on.

Web version (for a browser preview):
```sh
npm run check     # build the web apps and run the tests
```

## Pictures

Letters and words use real pictures, not emoji. Put one image per item in the folder for its language:

```
images/mr-IN/swar-9.png     ऐ — ऐरावत
images/mr-IN/vyanjan-1.png  क — कमळ
```

- File name: the item id from `content/items.json` (for example `swar-9`), in PNG.
- Size: square, about 512 × 512 px, transparent background.
- If a file is missing, the app shows the letter and word without a picture. Nothing breaks.
- Both the Android and web builds pick up these files: run `npm run check` and `npm run android:assets`.

## Adding a language

1. Create `locales/<tag>.json` (copy `locales/en-IN.json`). It needs every key in
   `REQUIRED_UI` in `scripts/lib.js`, a title for every topic, and a name for every item.
2. Add an entry to `apps.json`. Each language gets one entry.
3. Run `npm run check` and `npm run android:assets`. The build lists any missing or
   misspelled keys, so an incomplete language cannot ship.

## Before you publish

- **Package names** use `com.kidsapp`. Change it to your own domain before publishing.
- **Translations** are drafts. Have a native speaker and an early-childhood teacher
  review every language. Check the alphabet words especially.
- **Speech** uses the phone's voice for that language. If a phone has no voice for the
  language, the app stays silent instead of reading Indic text in the wrong voice.
  Many phones need the language's text-to-speech data installed.
- **Icons:** the launcher icon is a simple star. Replace it with final artwork.
- **Release signing** is not set up yet.
