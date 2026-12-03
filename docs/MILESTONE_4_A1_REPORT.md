# M4 phase A1 report: audio asset tooling and manifest

Status: **A1 ACCEPTED AND CLOSED by the owner on 2026-12-03** (see "Owner acceptance" at the end; acceptance audit in section 8; production gate verification in section 9, which supersedes the "not verified" and `audio_profile` statements in section 8). A2 is a separate step: its plan is `MILESTONE_4_A2_PLAN.md` and is awaiting approval; nothing of A2 is implemented. Authorised by the owner on 2026-12-03 (decisions A65). A2 has **not** been started and
will not be without the owner's explicit approval. Design: `MILESTONE_4_A1_PLAN.md`. How to use it: `audio-authoring.md`.

**Approved plan: `docs/MILESTONE_4_A1_PLAN.md` revision 3, commit `ee7157a`** (the owner's brief said "revision 2, commit ee7157a"; see section 8.2). Implementation commit: `1e3f7b9`; audit changes: the commit after it.

## 1. What was built

- Typed, strict manifest and voices schemas (Zod), asset-id grammar `<locale>.<speaker>.<category>.<key>`, explicit revisions with `currentRevision`, append-only history.
- Separate `audio-src/` (approved production files only); candidates, working and reviewed files live in git-ignored `audio-work/`; masters never in the repository.
- Metadata-only seeding: **136 planned assets** (111 item words, 25 lesson titles, narrator), all `planned`, no file, no hash, no approval, no letters (D2), no prompt wording. **No recording, placeholder or synthetic audio exists.**
- A dependency-free M4A header reader (container, codec, channels, sample rate, duration).
- Commands: `audio:seed`, `audio:promote`, `audio:build`, `audio:check`, `audio:report`, `check:audio-bundle`.
- 21 validation rules (list in `audio-authoring.md` section 5) and a deterministic generated registry `src/audio/generated/mr-IN.ts` (empty; `AUDIO_PACK_VERSION` is the hash of the empty set).
- CI: `audio:check --base <previous commit>` and `check:audio-bundle` after both exports (`.github/workflows/ci.yml`; checkout now has full history).
- No new dependency, no app code changed, nothing in `src/` imports the registry or the tools.

## 2. Safeguards and how each is enforced

| Safeguard | Enforcement | Test |
|---|---|---|
| `promote` never grants or changes approval | writes only `file/format/durationMs/bytes`; refuses unless every approval is already recorded and the candidate hash equals the recorded hash | promote tests compare every other field before and after; 6 missing-approval cases; hash mismatch; planned/recorded/in-review refused |
| Approval explicit, human, auditable | rule 9: native-speaker, educator, technical and owner approval each need status, role, date and reference | rule 9 cases |
| Approved revisions immutable; replacement needs a new revision and its own approval | rule 19 against a base ref; `promote` refuses a revision that already has a file | rule 19 cases incl. a correct replacement allowed |
| Append-only history, hash verification | rules 19 and 6 | removal, edit, forged entry, changed hash |
| Masters, working files, reviewed recordings outside the repo | rule 14 (all master extensions, case-insensitive) except `assets/spikes` and `test-support`; `audio-work/` ignored | 7 extensions, 5 locations |
| No personal data, contracts, private notes | schema has no free-text fields; rule 21 rejects email, phone, URL shapes | 4 shapes; hashes and dates not mistaken |
| `zxx` only for effects with no transcript | rule 20 | covered |
| Developer or test audio never in a production bundle | rule 14 (by hash, in `audio-src`) and rule 18 (by content, in the export) | fixture and tone cases; real dev-build control (section 4) |
| No fake or production clips | seeded manifest has no files; real-repo test asserts no audio file under `audio-src/` | real-repo tests |
| 150 KB and 4 MB limits | rule 8, labelled provisional in the manifest, report and docs | cap cases |

## 3. Tests and checks

| Check | Result |
|---|---|
| `npm run typecheck` | pass |
| `npm run lint` | pass (0 errors, 0 warnings) |
| `npm run format:check` | pass |
| `npm test` (all) | **580 tests, 43 suites, all pass** (baseline before A1: 444 tests, 37 suites; **A1 adds 136 tests in 6 suites**: ids and m4a 20, check rules and immutability 55, promote, seed, registry, report, bundle guard and real-repo 34, build gate and git end-to-end 10, production-gate and workflow bypass tests 17) |
| M3 and A0 regression | the existing suites (including `__tests__/dev/audioA0.test.ts`, content, app) pass unchanged |
| `npm run validate:content`, `npm run content:check` | pass |
| `npm run audio:check` | "Audio assets are valid for mr-IN" |
| `npm run audio:check -- --base HEAD` | pass; `--profile release` fails with 136 problems (all required assets unapproved), which is the intended release gate |
| `npm run audio:build` twice | identical bytes (also unit-tested, including asset order) |
| Failure tests | missing file, duplicate id, unapproved/incomplete approval, altered hash, altered size, wrong format, stale transcript, master file, stale registry, history tampering, personal data: each fails with its rule number |

## 4. Bundles

| Build | Android | iOS |
|---|---|---|
| Normal JS bundle (hbc) | about 4,571,236 bytes (builds of the same source vary by 1 to 2 bytes; the pre-A1 build is within that) | 4,584,008 bytes |
| Whole `dist/` | 5,137,125 bytes | 5,150,086 bytes |
| `check:bundle` (no dev tools, no large test assets) | pass | pass |
| `check:audio-bundle` (audio only as the registry lists) | pass; no audio at all | pass; no audio at all |

Control: an Android export with `EXPO_PUBLIC_ENABLE_SPIKES=1` (developer tools) is 4,754,659 bytes of JS and 8,981,480 bytes in total; it **does** contain
the six A0 tones, and both guards correctly **fail** on it ("developer tone or test fixture is in the bundle"). A normal build contains neither the tones nor the A0 panel text.

## 5. Not verified, and known gaps

- **No device testing was done or is claimed.** A1 adds no runtime code, so there is nothing to run on a phone. Android and iOS were checked by Expo export only; the iOS project generation step runs in CI.
- (Resolved in the audit, section 8.1: the release and pilot profiles are now wired into a release workflow, the APK workflow's optional input and the EAS production hook.)
- The M4A reader cannot prove that a file decodes or sounds right; pronunciation, tone and rights are human reviews.
- The "registry clips must be bundled" half of rule 18 activates only once application code imports the registry (A2 onward); it is implemented and unit-tested but cannot yet be exercised on a real export.
- 150 KB and 4 MB are provisional; the 48 to 96 kbps band and the 64 kbps target are confirmed only after the A3 pilot.
- Spoken forms of lesson titles (for example "स्वर १") are left empty (`transcript: null`) for the educator; they are not invented.

## 6. Out of scope and untouched

A2 (audio manager, child settings), A3 (lesson integration, pilot), production recording and approval, letter clips, curriculum changes, M5, new dependencies.

## 7. Request to the owner

Review and, if satisfied, accept A1 explicitly. A2 needs a separate plan approval and authorisation.

## 8. Final acceptance audit (requested by the owner before acceptance)

### 8.1 CI release protection

**Workflows executed before the audit.** `ci.yml` (Checks; on push to the branch, pull requests, manual): checkout (full history), Node 22, `npm ci`, `typecheck`, `lint`, `format:check`, `npm test`, `validate:content`, `content:check`,
`audio:check --base <previous commit>`, `export:android`, `assert-no-dev-tools.mjs`, `check:audio-bundle`, `export:ios`, `check:audio-bundle`, `expo prebuild --platform ios`. `android-apk.yml` (APK; on source changes or manual): `npm ci`, `npm test`, prebuild, Gradle `assembleRelease`
(signed with the debug key, for testing). `eas.json` has a `production` profile and **no** audio check.

**Finding (a real gap).** The plan requires that release and pilot builds reject missing, invalid or unapproved required audio (plan section 5.1, rule 16, section 8 "a release workflow runs `audio:check --profile release`", acceptance criterion 5). The command and rule existed and were tested,
but **no workflow or build ran it**. So today:
- an **invalid** asset (bad hash, wrong format, incomplete approval, stale registry) **is** rejected: by `ci.yml`, by `npm test` (a real-repository test runs the full check, which also gates the APK workflow), but **not** by an EAS production build, which runs neither;
- an **unapproved required** asset (for example every one of the 136 planned assets) **could ship** in a release or production build, because only the release profile rejects it and nothing ran that profile.

**Smallest safe solution, implemented (consistent with the approved plan).** Ordinary builds are unaffected; only builds that declare themselves release or pilot are gated.
- `npm run audio:gate` (`scripts/audio-gate.ts`): always runs the full validity check; adds the `release` profile when `EAS_BUILD_PROFILE=production`, or the profile named by `AUDIO_PROFILE` (`pilot`, `release`, or `none`). A production build **cannot be switched down** (no override applies).
- `package.json` `eas-build-post-install` runs `audio:gate`, so an EAS **production** build is refused while any required asset is unapproved or invalid; development and preview EAS builds only run the validity check, which passes with zero recordings.
- `.github/workflows/audio-release-gate.yml` (manual, or on a `v*` or `release-*` tag): `audio:check --profile release|pilot`, both exports, and the bundle guard.
- `android-apk.yml`: (as first audited, a manual `audio_profile` input; **replaced in section 9** by `build_kind`).
- Verified locally: no profile, preview and `AUDIO_PROFILE=none` pass; `EAS_BUILD_PROFILE=production` fails with 136 problems and "this build is refused"; `AUDIO_PROFILE=pilot` passes (no asset is marked pilot yet). Unit tests cover the profile choice (including that production cannot be lowered) and the release profile failing on unapproved and on altered assets.
- **Consequence for the owner:** an EAS **production** build will fail until every release-required asset (all 136, as seeded) is approved. That is the approved intent (narration is a release requirement); development, preview, CI and test APK builds are not affected. If you want a production build before all narration exists, the right change is to mark fewer assets `requiredIn: ["release"]` by a reviewed manifest edit, not to disable the gate.
- **Not verified:** the EAS hook name and the `EAS_BUILD_PROFILE` variable are taken from knowledge of EAS and could **not** be checked against the Expo documentation (docs.expo.dev is not reachable from this session), and no EAS build was run. If the hook name were wrong the hook would simply not run, so it must be confirmed with the first EAS production build. The GitHub workflows were validated as YAML only; they have not been run on GitHub.

**A second gap found while auditing, fixed.** `--base` swallowed every git error and treated it as "nothing to compare", so after a force-push (the previous commit missing from the clone) the immutability and history check **would have been skipped silently**. It now **fails closed** with a clear message,
and it compares against the **merge base** (so a base branch that moved on is not misread as removed approvals). An all-zero ref (a new branch), no ref, or a manifest that did not exist at the base still compare with nothing. Tested end to end against a real temporary git repository.

### 8.2 Plan revision

- Revision 1 (`e95d34f`): the first plan, awaiting approval. Revision 2 (`b8aef46`): written after the owner's detailed brief; **never approved**. Revision 3 (`ee7157a`): the owner's approval of the design and its ten decisions, and the mandatory safeguards. **Revision 3 is the approved plan, and the one implemented.**
- The implementation used revision 3 because it is the approved text: the owner's brief named "revision 2" but also "commit ee7157a", and that commit contains revision 3. The A1 authorisation (A65) says "following the approved plan"; revision 3 is that plan. If you intended revision 2, say so: revision 3 is a superset of it.
- Changes from revision 2 to 3: the A0 acceptance gate wording (T7, T8, T9 at 3 of 3 with one strategy, never inferred); the six owner safeguards (section 0.1); `reviewRef` and `approvalRef` fields and an append-only `history` list in the manifest; `promote` restricted to records whose approvals a person already wrote;
  `--base` and rules 19 (immutability and history), 20 (`zxx` reserved) and 21 (no personal data); the decisions table changed from "recommendations" to the owner's ten decisions; the stale A0 state text removed.
- Deviations from the plan, all small and stated: `promote` takes `<assetId> <revision> <candidate>`; the plan said one silent fixture and "a hash guard in `assert-no-dev-tools.mjs`", but the guard is a separate `assert-audio-bundle.ts` and there are four test fixtures (three silent, one very quiet noise, because silence encodes below the 48 kbps floor). The plan's "mutation checks" were run by hand (below), not as an automated test.

### 8.3 Final safeguards, confirmed

| Question | Answer | Evidence |
|---|---|---|
| Can approval history be rewritten or removed without a failing check? | **No, when compared with a base** (CI always supplies one; now fails closed). A local `audio:check` without `--base` cannot see history rewrites; CI is the enforcement point | tests: removed, edited and forged entries, removed approved revision or asset; git end to end |
| Can an approved file be silently replaced? | **No.** A changed hash, a changed file with a matching manifest edit, a changed approval, or a `currentRevision` switch without a `current-changed` entry all fail rule 19; `promote` refuses a revision that already has a file; a replacement needs a new revision with its own approval | tests incl. a file swapped with the manifest updated to match; a proper replacement passes |
| Do test fixtures or A0 tones enter normal bundles? | **No.** Android and iOS normal exports pass both guards; the developer-tools control build contains the six tones and both guards fail on it. `src/` (outside `src/dev/`) imports no test support or tones | export checks; real-repo test |
| Are the seeded 136 assets still planned and unapproved? | **Yes.** All `planned`, no file, hash, approval or history, no `currentRevision`; no audio file under `audio-src/`; letters deferred; the registry is empty | real-repo tests; `audio:report` |

**Mutation checks (by hand, then restored):** immutability check off, 3 tests fail; promote's approval gate off, 7 fail; tone guard off, 1 fails. All restored; the suite is green.

### 8.4 Checks after the audit changes

`typecheck`, `lint`, `format:check`: pass. `npm test`: 563 tests, 42 suites, pass. `validate:content`, `content:check`, `audio:check --base HEAD`, `audio:gate`: pass. Android and iOS exports: `check:bundle` and `check:audio-bundle` pass; hbc 4,571,235 and 4,584,008 bytes. The Android size of an unchanged source varies by 1 to 2 bytes between builds.
No recording, curriculum change or A2 work was added.

## 9. Final production gate verification

Nothing in this section starts A2, adds a recording or changes the curriculum.

### 9.1 EAS production hook

**Verified from documentation.** The docs site `docs.expo.dev` is blocked from this session (HTTP 403 from the proxy), so the rendered site was **not** read. The documentation **source** that the site is built from, in Expo's public repository (`github.com/expo/expo`, `main` branch, fetched over `raw.githubusercontent.com`), was read:
- `docs/pages/build-reference/npm-hooks.mdx` ("Build lifecycle hooks"): six hooks, `eas-build-pre-install`, **`eas-build-post-install`**, `eas-build-on-success`, `eas-build-on-error`, `eas-build-on-complete`, `eas-build-on-cancel`. For Android, `eas-build-post-install` "runs once after `npm install` and `npx expo prebuild` (if needed)" have completed; for iOS also after `pod install`. The hooks are set as scripts in `package.json`. **Warning on the page: "The lifecycle hooks are not executed by the build process in custom builds."**
- `docs/pages/eas/environment-variables/usage.mdx` ("Built-in environment variables"): `EAS_BUILD=true`, `EAS_BUILD_PLATFORM`, and **`EAS_BUILD_PROFILE`: "The name of the build profile from eas.json, for example, `production`"**.
So the hook name `eas-build-post-install` and the variable names are **documented**. This is the `main` branch of the docs, not a snapshot pinned to SDK 58.

**Not verified.**
- That the hook **executes in a real EAS production build of this project**: no EAS build was run (it needs an Expo account and a build; none was made).
- That a **non-zero exit of the hook fails the build**: the page shows a failing hook ("Permission denied") but does not state in so many words that it fails the build. This is the expected behaviour and is not confirmed. The first EAS production build must be watched to confirm it.
- Behaviour on a custom EAS build is documented as "hooks do not run"; `eas.json` has none (a test asserts no profile has custom-build `config`).

**Hardening done because profile names are arbitrary.** Previously only the exact name `production` was gated. Now, on EAS (`EAS_BUILD=true` or `EAS_BUILD_PROFILE` set), **only `development` and `preview` are developer builds; every other profile name, a missing name, and any case variant is a release build**, and `AUDIO_PROFILE` can never lower it. A new profile such as `staging` is therefore gated by default.

**Reproducible test (automated, `__tests__/audio/buildGate.test.ts`).** It runs `npm run eas-build-post-install` as EAS would, with EAS-style variables:
- `EAS_BUILD=true EAS_BUILD_PROFILE=production`: **exits non-zero**, prints `[rule 16 required asset]` lines and "this build is refused (profile release)".
- the same with `AUDIO_PROFILE=none`: still fails; `EAS_BUILD_PROFILE=staging`: fails.
- `development`, `preview` and a run with no EAS variables: **exit 0 with no output** (zero approved recordings is fine).
Manual equivalent: `EAS_BUILD=true EAS_BUILD_PROFILE=production npm run eas-build-post-install; echo $?`.
This proves the hook script behaves correctly when invoked; it does **not** prove EAS invokes it.

### 9.2 Android release workflow

Workflows that can produce an installable build: **only `android-apk.yml`** (`gradlew assembleRelease` / `assembleDebug`). No workflow builds an AAB, signs with a release key, or calls EAS. The Gradle `release` APK is **signed with the debug key** (no keystore exists in the repository or workflow), so it can be installed on a phone but not published to a store.
- The `audio_profile` input (with its `none` option) was **removed**. There is now `build_kind`: `test` (default, and what every push builds) or `release`. The audio gate step has **no condition**, runs before the build, and takes `AUDIO_PROFILE` from `build_kind == 'release'`. There is no value that selects "none" for a release build.
- A `release` build also refuses developer tools and development clients (a guard step with no condition).
- Artifact names: `kids-learning-test-apk` (was `kids-learning-apk`) and `kids-learning-release-candidate-apk`.
- **Owner decision needed:** this keeps the phone-testing pipeline (every push) working without approved recordings by calling it a **test** build. A "test" APK is not a production candidate. If you would rather have **no** build that skips the release gate at all, the push-triggered APK build would also fail until all 136 assets are approved; that is not done because it would stop device testing.
- Automated tests (`buildGate.test.ts`) parse the workflows: every workflow that builds an APK or AAB or calls `eas build` must contain the gate step before the build, without `if:` or `continue-on-error`; no `audio_profile` or "none" in the gate; the release guard exists. Mutation checks (conditional gate, `AUDIO_PROFILE: none`, hook renamed, production lowered) each made tests fail and were restored.

**Demonstrated on GitHub** (real runs on this repository, commit `5ef9e3f`):
- Push (a `test` build): Checks **success**, Android APK **success**.
- `Android APK` dispatched with `build_kind=release`: **failed at the "Audio gate" step**; the SDK install, prebuild, Gradle build and upload steps were all **skipped**. No release APK was produced.
- `Audio release gate` dispatched with `profile=release`: **failed at "Required audio is approved and valid"**; both exports and bundle checks were skipped.

### 9.3 GitHub release workflow

- `audio-release-gate.yml` is triggered by `workflow_dispatch` and by pushes of tags `v*` and `release-*`. Its manual run was shown to fail and block its own later steps (above). **The tag trigger itself was not exercised**: pushing a tag publishes a ref, and none was created. Tests assert the trigger text.
- **There is no release workflow that publishes anything** (no GitHub Release, no store submit, no AAB, no EAS call). A failing gate therefore makes that workflow run red; it does **not** by itself stop anyone creating a tag or running `eas build` by hand. What blocks an EAS production build is the hook (9.1, partly unverified), and what blocks a release APK is the gate step (9.2, demonstrated).
- **Branch protection and release configuration: not configured.** Queried through the GitHub API: the branch `ccr-d65178b3-2vrto8` (which is also the repository's default branch) returns "Branch not protected", and the repository has **no rulesets**. The repository is public and has no tags. Manual setup the owner still has to do on GitHub, none of which has been done or verified:
  1. protect the default branch and require the `Checks` workflow to pass before merging (and no force-push, which would also remove the history the immutability check depends on);
  2. add a tag ruleset for `v*` and `release-*` so only the owner can create them;
  3. if a publishing workflow is added later, make it depend on the gate job, or use a GitHub Environment with required reviewers;
  4. in EAS, restrict who can start `production` builds, and confirm the hook runs on the first production build.

### 9.4 Checks run

`typecheck`, `lint`, `format:check`: pass. `npm test`: **580 tests, 43 suites** pass. `validate:content`, `content:check`, `audio:check --base HEAD`, `audio:gate` (no profile): pass. Android and iOS exports: `check:bundle` and `check:audio-bundle` pass.

### 9.5 Verified and unverified, in one list

Verified: the hook and variable names against Expo's documentation source; the hook script's behaviour under EAS-style variables (automated); the workflows' gate steps by tests and by real GitHub runs (release APK and release-gate fail at the gate; test builds succeed); no unprotected-branch claim made.
Unverified: that EAS runs the hook in a real production build and fails the build on a non-zero exit; the rendered docs site and the SDK-58-pinned page; the tag trigger; any branch protection or tag rules (none exist); store or signing configuration (none exists).

## 10. Owner acceptance

On 2026-12-03 the owner accepted and closed **M4 A1, Audio Asset Tooling and Manifest**. Accepted commits: `1e3f7b9` (initial implementation), `313834b` (production gate and immutability audit fixes), `5ef9e3f` (release workflow enforcement), `119362b` (final documentation and handoff). Recorded accurately:

1. A1 implementation is **accepted and complete**.
2. The EAS lifecycle hook (`eas-build-post-install`) was verified against Expo's public documentation **source** and tested locally; **its execution and its failure behaviour in a real EAS production build remain UNVERIFIED** (confirm on the first production build).
3. The GitHub release gate and the Android `build_kind=release` workflow were exercised on GitHub and **correctly blocked unapproved audio**.
4. **Default-branch protection and tag restrictions remain owner setup tasks** (section 9.3); none is configured.
5. **Test APKs remain available** for development and device testing (`build_kind=test`, debug-signed, the default for pushes).
6. All **136 seeded assets remain `planned` and unapproved**.
7. **No production recordings exist.**
8. **No A2 implementation has started.** The A2 plan (documentation only) is `MILESTONE_4_A2_PLAN.md`, design approved by the owner; implementation not authorised (see `decisions.md` A70).
