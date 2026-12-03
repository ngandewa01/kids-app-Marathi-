# M4 phase A1 report: audio asset tooling and manifest

Status: **A1 implemented, pending owner acceptance.** Authorised by the owner on 2026-12-03 (decisions A65). A2 has **not** been started and
will not be without the owner's explicit approval. Design: `MILESTONE_4_A1_PLAN.md`. How to use it: `audio-authoring.md`.

Note on the plan reference: the owner's brief cites "revision 2, commit ee7157a". The file in that commit is **revision 3** (revision 3 is
the version last changed in ee7157a, and the one approved as the design); A1 follows that file.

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
| `npm test` (all) | **553 tests, 41 suites, all pass** (baseline before A1: 444 tests, 37 suites; **A1 adds 109 tests in 4 suites**: ids and m4a 20, check rules and immutability 55, promote, seed, registry, report, bundle guard and real-repo 34) |
| M3 and A0 regression | the existing suites (including `__tests__/dev/audioA0.test.ts`, content, app) pass unchanged |
| `npm run validate:content`, `npm run content:check` | pass |
| `npm run audio:check` | "Audio assets are valid for mr-IN" |
| `npm run audio:check -- --base HEAD` | pass; `--profile release` fails with 136 problems (all required assets unapproved), which is the intended release gate |
| `npm run audio:build` twice | identical bytes (also unit-tested, including asset order) |
| Failure tests | missing file, duplicate id, unapproved/incomplete approval, altered hash, altered size, wrong format, stale transcript, master file, stale registry, history tampering, personal data: each fails with its rule number |

## 4. Bundles

| Build | Android | iOS |
|---|---|---|
| Normal JS bundle (hbc) | 4,571,236 bytes (identical to the pre-A1 value) | 4,584,008 bytes |
| Whole `dist/` | 5,137,125 bytes | 5,150,086 bytes |
| `check:bundle` (no dev tools, no large test assets) | pass | pass |
| `check:audio-bundle` (audio only as the registry lists) | pass; no audio at all | pass; no audio at all |

Control: an Android export with `EXPO_PUBLIC_ENABLE_SPIKES=1` (developer tools) is 4,754,659 bytes of JS and 8,981,480 bytes in total; it **does** contain
the six A0 tones, and both guards correctly **fail** on it ("developer tone or test fixture is in the bundle"). A normal build contains neither the tones nor the A0 panel text.

## 5. Not verified, and known gaps

- **No device testing was done or is claimed.** A1 adds no runtime code, so there is nothing to run on a phone. Android and iOS were checked by Expo export only; the iOS project generation step runs in CI.
- The `--profile release` and `--profile pilot` checks are **not wired into CI** (nothing is approved; they would fail by design). They must be added to the release workflow when clips exist.
- The M4A reader cannot prove that a file decodes or sounds right; pronunciation, tone and rights are human reviews.
- The "registry clips must be bundled" half of rule 18 activates only once application code imports the registry (A2 onward); it is implemented and unit-tested but cannot yet be exercised on a real export.
- 150 KB and 4 MB are provisional; the 48 to 96 kbps band and the 64 kbps target are confirmed only after the A3 pilot.
- Spoken forms of lesson titles (for example "स्वर १") are left empty (`transcript: null`) for the educator; they are not invented.

## 6. Out of scope and untouched

A2 (audio manager, child settings), A3 (lesson integration, pilot), production recording and approval, letter clips, curriculum changes, M5, new dependencies.

## 7. Request to the owner

Review and, if satisfied, accept A1 explicitly. A2 needs a separate plan approval and authorisation.
