# Audio authoring guide (M4 phase A1 tooling)

How audio assets are described, reviewed, approved, added, checked and replaced. The design is `MILESTONE_4_A1_PLAN.md`; where
files live outside the repository is `audio-handover.md`. **No production recording exists yet; nothing is approved.**

## 1. Where things are

| What | Where | In git |
|---|---|---|
| Asset descriptions, revisions, statuses, approvals, history | `audio-src/<locale>/manifest.json` | yes |
| Speakers and their rights metadata (credit text, contract *reference*, consent date) | `audio-src/voices.json` | yes |
| **Approved** production clips | `audio-src/<locale>/<speaker>/<category>/<key>.r<N>.m4a` | yes (none yet) |
| Candidates, working and reviewed files | `audio-work/` | **no** (git-ignored) |
| Masters (WAV), contracts, personal details, private notes | studio and the owner's private backup | **never** in the repository |
| Generated registry (the app resolves an asset id to a clip through it) | `src/audio/generated/<locale>.ts` | yes (empty until a clip is approved) |
| Test-only fixtures | `test-support/audio/` | yes; never bundled; `audio:check` rejects them in `audio-src/` |

Asset id: `<locale>.<speaker>.<category>.<key>`, for example `mr-IN.narrator.word.numbers.1`. Categories: `word`, `letter`, `title`,
`prompt`, `reaction`, `effect`. `zxx` is only for language-neutral effects with no spoken transcript. A re-recording is a new
**revision** of the same id, never a new id.

## 2. Commands

| Command | Does |
|---|---|
| `npm run audio:seed [-- <locale>]` | Adds a `planned` asset for each item word and lesson title in the content that has none. Creates no file, no recording, no approval, no letters, no prompt wording. Idempotent; never edits or removes an existing asset. |
| `npm run audio:promote -- <assetId> <revision> <candidate-file> [--dry-run]` | Copies a reviewed candidate to its production path and writes **only** `file`, `format`, `durationMs`, `bytes`. **Never grants approval.** Refuses unless a person has already recorded every approval, and unless the candidate's SHA-256 equals the recorded hash. |
| `npm run audio:build` | Regenerates the registry (deterministic: sorted, no timestamps, no machine paths). |
| `npm run audio:check [-- --profile pilot\|release] [-- --base <git-ref>] [-- --work]` | Runs all 21 rules. `--base` also enforces immutability and append-only history against that ref; `--work` also reports files in `audio-work/` that match no revision. |
| `npm run audio:report` | Coverage by category, profile and lesson; bytes against the provisional cap. |
| `npm run audio:gate` | Build gate: validity always; the release profile on any EAS profile other than development and preview (cannot be lowered), or the profile in `AUDIO_PROFILE`; on EAS only `development` and `preview` are developer builds. |
| `npm run check:audio-bundle` | After `export:android` / `export:ios`: the bundle holds no audio except what the registry lists, and no developer tone or test fixture. |

CI runs `audio:check --base <previous commit>` (it fails if that commit is missing from the clone, never skips) and `check:audio-bundle` after each export.
The release gate (`audio:gate`, the `Audio release gate` workflow, the APK workflow's `build_kind` (`release` always enforces the gate), and the `eas-build-post-install` hook, which treats every EAS profile except `development` and `preview` as a release build) fails while any asset marked `requiredIn: ["release"]` is not approved or any asset is invalid. Ordinary development, preview and CI builds are not affected. Today a production build fails on all 136 seeded assets, which is the correct answer.

## 3. The approval workflow

Statuses of a revision: `planned` → `recorded` → `in-review` → `approved`, or `rejected` / `superseded`. Every status and every
review or approval is **written by a person in a reviewed commit**. No tool changes a status or an approval.

1. **Plan**: `audio:seed` (or a person adds an asset). Status `planned`; no file, no hash.
2. **Record and convert outside the repository** (studio masters stay with the studio and the owner's backup). Keep the candidate in `audio-work/`.
3. **Technical, native-speaker and educator review** are recorded in the revision's `review` block (status, reviewer *role*, date, a reference such as `REVIEW-…`; no names or contact details). Record the candidate's SHA-256 in `sha256` and the master's SHA-256 in `recording.masterSha256`, the batch reference and recording date, and the contract reference in `rights`.
4. **Owner approval** is recorded in `approval` (`approvedByRole: owner`, date, `approvalRef`), the status becomes `approved`, `currentRevision` is set, and a `history` entry (`action: approved`, with the same reference) is **appended**. This is a human edit reviewed in a commit.
5. **`npm run audio:promote -- <id> <revision> <candidate>`** copies the file and writes the measured technical facts. It fails if step 3 or 4 is incomplete.
6. `npm run audio:build`, then `npm run audio:check`. Commit manifest, clip and registry together.

Letter clips (`category: letter`) cannot go beyond `planned` until `decisions.letters` is approved by the educator (D2).

## 4. Replacing a clip

An approved revision is **immutable**: its file, hash, review, approval, recording and rights fields never change, and history is append-only. To replace:

1. Add revision N+1 to the asset (status `planned` → … → `approved` through the same workflow, with its **own** review and approval).
2. When it is approved: set `currentRevision` to N+1, set revision N to `superseded` (and remove its file), and append `superseded` and `current-changed` history entries carrying the approval reference.
3. `audio:check --base <ref>` (rule 19) rejects any other change to an approved revision, a removed or edited history entry, or a changed `currentRevision` without a `current-changed` entry.

## 5. What `audio:check` fails on

Schema; id grammar and consistency; duplicate ids; missing and unreferenced files; hash and size mismatches; format (one AAC-LC mono
48 kHz track, declared bitrate 48 to 96 kbps); duration (within 50 ms) and the **provisional** 150 KB per clip and 4 MB per pack
caps; any file for an unapproved revision; incomplete approvals; transcript or title that no longer matches the content; an item that
no longer exists; missing rights metadata; letters before D2; master-type files (`.wav .aif .aiff .flac .caf .w64`) or developer
tones anywhere outside `assets/spikes/` and `test-support/`; a `currentRevision` that is not an approved revision; a stale or
hand-edited registry; changed approved history (with `--base`); misuse of `zxx`; and any manifest string that looks like an email
address, telephone number or URL. Each message names the file or asset, the rule number and the fix.

## 6. Limits of the tooling (read before trusting a green check)

- The M4A reader checks the container, codec, channel count, sample rate and duration from the file header. It **cannot prove a file decodes** or sounds right; a person listens (review step 3).
- **No tool can check pronunciation, tone or rights.** Those are human reviews recorded in the manifest.
- The 150 KB and 4 MB limits are **provisional engineering caps**, not promises, to be revisited after the pilot (D10).
- No production or placeholder recording exists, and nothing in the repository is TTS or synthetic voice.
