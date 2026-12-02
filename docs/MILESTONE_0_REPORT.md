# Milestone 0 report: compatibility spikes

Status: **implemented and device-tested on one phone.** Waiting for approval before Milestone 1.

Commits: `e30d1da` (spikes and plan), `400ea64` (CI prints APK permissions).

## What was built

A developer-only screen (off unless `EXPO_PUBLIC_ENABLE_SPIKES=1`) that checks, on a real phone:
audio, Lottie, Rive, Devanagari text, and a frame-timing baseline. No product screens changed
apart from a developer-only link on the welcome screen.

## Results

Test phone: OnePlus CPH2573, Android 16 (API 36), 360×792 dp, density 4. Hermes and the new
architecture (Fabric) are on. This is a recent, capable phone, not a budget one.

| Check | Result |
|---|---|
| Audio (`expo-audio` 58) | Tones play. Two players overlapped correctly (both beeps heard). Tap-to-sound time was not reported. |
| Lottie (`lottie-react-native` 7.5) | Renders and loops. |
| Rive (`rive-react-native` 9.8) | Native module starts and reports errors cleanly. A real `.riv` file loaded from a link **rendered**. Loading a bundled `.riv` asset is untested. The newer `@rive-app/react-native` 0.5 was not tested. |
| Devanagari | The bundled Noto Sans Devanagari renders conjuncts correctly (ज्ञानेश्वर, क्षत्रिय, प्रश्न, विद्यार्थी, ब्रह्मा, ऑक्टोबर). |
| Performance (rAF frame timing) | Idle 81 fps; 40 animated views 81 fps; 40 views + 6 Lottie 76 fps, 3% slow frames. Worst single frames were 28–67 ms. |
| Microphone permission | Not requested (checked with `aapt2` on the built APK). |

Verification: TypeScript clean, 20 of 20 tests pass, Android and iOS bundles build, native Android
release build succeeds on GitHub Actions (about 9 minutes).

## Findings

1. **Invalid character in the Marathi content.** `अॅ` (अ + vowel sign candra-e) is not a valid
   sequence and shows a dotted circle. The correct single character is `ॲ` (U+0972). To fix, with a
   test that scans all content for invalid sequences.
2. **Unneeded Android permissions** in the APK: `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE`,
   `WRITE_EXTERNAL_STORAGE`, `VIBRATE`, `WAKE_LOCK`, `ACCESS_NETWORK_STATE`. `INTERNET` is also
   present; it is needed only if the app downloads content. To block with `android.blockedPermissions`.
3. **APK size is 40 MB** (it was about 14 MB before the spikes). The font package bundles nine
   weights, and Rive adds native code. To trim to the weights used, then re-measure.
4. **The start-up timer is not meaningful as written.** `performance.now()` on this phone reports
   time since the phone started, not since the app started. The one useful number is the gap
   between the JS module loading and the first render, which was 45 ms. Real cold-start time needs
   a native measurement (`adb shell am start -W`).
5. **No budget-phone data.** All performance numbers come from a recent phone.

## Recommendations

- Use **Lottie** for light effects (stars, confetti, transitions).
- Use **expo-audio** for sound.
- Bundle **Noto Sans Devanagari**, regular and bold only.
- **Rive:** it works with `rive-react-native` 9.8 on this phone. Decide after Milestone 5 whether
  to commit, once real character files exist and a budget phone has been tested. Treat the newer
  Rive package as a later migration, not a Milestone 1 dependency.
- Test on a **budget Android phone** before setting any animation budget.

## Open items carried forward

- Decisions 2 and 3 (one app or one app per language; account ownership) block Milestone 1.
- Tap-to-sound time, bundled `.riv` loading, and budget-phone performance.
