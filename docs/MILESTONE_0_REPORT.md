# Milestone 0: compatibility spikes

**Status: ACCEPTED by the product owner, with the caveats listed below.** Accepted on the strength of
checks on one phone (OnePlus CPH2573, Android 16). It was not tested on a low-end phone or on iOS.

## Second device run (fixed build, same phone)

- Start-up timer corrected: app code loaded to first screen 61 ms.
- Tap to sound: 89 ms and 101 ms.
- Audio narrator 1.60 s; Lottie bounces; bundled font draws conjuncts correctly.
- Performance 79 to 80 fps in all three scenarios, worst frame 36 to 43 ms, 2 to 4% slow frames
  (JavaScript-side timing only; the phone was at 11% battery).
- Rive: a **bundled** `.riv` file (Sobo by Patgrivet, CC BY) renders, reported by the product owner.
- The dotted circle on "अॅ" was invalid sample text (अ + ॅ), not a font fault. Corrected to ॲ.

## What is implemented (in code)

A developer-only screen (`src/dev/spikes`, route `/spikes`, hidden unless built with
`EXPO_PUBLIC_ENABLE_SPIKES=1`) with five checks: audio (`expo-audio`), Lottie, Rive
(`rive-react-native` 9.8), Devanagari text (phone font against bundled Noto Sans Devanagari), and a
frame-timing baseline. Plus fixes made after the first device run: the `ॲ` character, blocked
permissions, two font weights instead of nine, and a corrected start-up timer.

## What was tested on a device

Phone: OnePlus CPH2573, Android 16 (API 36), 360×792 dp, density 4. Hermes and the new
architecture on. A recent, capable phone. **This was the first spike build, before the fixes.**

| Check | Result on the phone |
|---|---|
| Audio | Tones played. Two players overlapped (both heard) |
| Lottie | The test ball bounced |
| Rive | The native module answered with an error for a bad link. A real `.riv` file loaded from a link **rendered** |
| Devanagari | The bundled font drew conjuncts correctly (ज्ञानेश्वर, क्षत्रिय, प्रश्न, विद्यार्थी, ब्रह्मा, ऑक्टोबर). The phone's own font showed a dotted circle on `अॅ`, which was invalid text |
| Performance | Idle 81 fps; 40 animated views 81 fps; 40 views + 6 Lottie 76 fps, 3% slow frames (JavaScript-side timing only) |

## What was verified without a device (in CI, from the build output)

TypeScript, lint, formatting and tests pass. Android and iOS JavaScript bundles build. The native
Android release build succeeds. The APK's permission list (checked with `aapt2` on the build that
included the fixes): **no microphone**; draw-over-other-apps, storage read and write, and vibrate are
**gone**; internet, network state, wake lock and audio-settings permissions remain.

## Still unverified (accepted as known gaps)

- Anything on a **low-end phone**, and any measurement of graphics-thread cost. No such phone is
  available; keep animation light and re-test before release if one can be borrowed.
- Rive animation states and inputs beyond rendering (no interaction test).
- **iOS**: only the JavaScript bundle and project generation are checked. There is no native build
  or device run.

## Correction to an earlier claim

I said the APK grew from 14 MB to 40 MB, mostly from fonts and Rive. That compared a compressed
download with a file on disk, and was wrong. The real 39 MB APK (arm64 only): React Native's
libraries 6.7 MB, Rive 5.7 MB, Hermes 2.6 MB, SQLite 1.6 MB, Reanimated 1.6 MB, Worklets 1.2 MB, app
code about 8 MB, JavaScript 3.5 MB. The font trim saved about 1.7 MB.

## Recommendations (not decisions)

- Lottie for light effects; `expo-audio` for sound; bundled Noto Sans Devanagari in two weights.
- Rive stays optional. It rendered a file on one phone; the final choice waits for approved
  characters and a budget-phone test.
