# Decision log

Status words: **approved** (stated by the product owner), **default** (the platform's own setting,
left unchanged), **unconfirmed** (not approved; do not assume), **open** (not yet discussed).

## Approved

| # | Decision | Notes |
|---|---|---|
| A1 | Reuse the existing Expo project, and its useful business logic, tests and components | The current UI and the temporary spike code are not retained as they are |
| A2 | Start with **one application supporting multiple language packs** | Separate per-language apps are not part of this stage |
| A3 | Database: **hand-written SQL with a migration runner**; no ORM for now | Applies from Milestone 2 |
| A4 | Localization: **typed language files and a simple layer**; no `i18next` for now | Built in Milestone 1 |
| A5 | **Rive stays optional.** Placeholders and lightweight animation first | Final character rendering waits for approved artwork |
| A6 | Roadmap and architecture in `docs/IMPLEMENTATION_PLAN.md` | Milestone 1 approved; later milestones need their own approval |

## Defaults, unchanged

| Item | Value | Why |
|---|---|---|
| Android minimum | Android 7.0 (API 24) | Expo SDK 58 / React Native 0.88 default. Raising it is possible but removes older budget phones |
| iOS minimum | iOS 16.4 | The lowest the Expo SDK 58 native modules support |

No platform configuration was changed. A different minimum would add `expo-build-properties`.

## Unconfirmed: do not assume

- Separate language-specific apps (and any build "variants" for them).
- Who owns the Expo, Google Play and Apple Developer accounts.
- The app's final name, icon and bundle identifiers. `com.kidslearning.marathi` and the working
  title are **placeholders**.

## Open (see the plan for the full list)

Animation approach (Rive, Lottie or images); narrator and character voices; curriculum scope and
lesson counts; free versus premium and pricing; game order; reward items; hosting for downloadable
packs; crash reporting; privacy policy and legal review; definition of "learning time" and data
retention; child profile fields (age or birth year).

## Milestone 0

Not closed. See `docs/MILESTONE_0_REPORT.md` for what is implemented, what was tested on a device,
and what is unverified.

## Third-party assets and credits

| Asset | Author | License | Use |
|---|---|---|---|
| `assets/spikes/sobo.riv` ("Sobo", Rive Community) | Patgrivet | CC BY | Milestone 0 developer test only. Not part of the product. Credit the author and link the license if it is ever shipped; note any changes. Source link not yet recorded. |

## Milestone 0 acceptance

Accepted by the product owner on 2026-12-03 after a second run on one Android phone. Known gaps:
no low-end phone test, iOS not run natively, Rive limited to a rendering check. Rive stays optional.
