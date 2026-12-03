# M4 phase A1 report: audio asset tooling and manifest

Status: **A1 implemented, pending owner acceptance** (final acceptance audit in section 8: one gap found and closed; one fail-open path fixed). Authorised by the owner on 2026-12-03 (decisions A65). A2 has **not** been started and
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
| `npm test` (all) | **563 tests, 42 suites, all pass** (baseline before A1: 444 tests, 37 suites; **A1 adds 119 tests in 5 suites**: ids and m4a 20, check rules and immutability 55, promote, seed, registry, report, bundle guard and real-repo 34, build gate and git end-to-end 10) |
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
- `android-apk.yml`: a manual `audio_profile` input (`none` default, `pilot`, `release`) running `audio:gate` before the build. Default builds are unchanged.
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
