# M4 phase A1 plan: audio asset tooling and manifest

Status: **plan awaiting the owner's approval. A1 has not started and no code has been written.** A0 is complete (`MILESTONE_4_A0_REPORT.md`, go recommended).
A1 needs the owner's separate approval. Parent plan: `MILESTONE_4_PLAN.md` (sections 3, 10, 11, 15). Handover rules: `audio-handover.md`.

## 1. Purpose

Build the **data and checks** that keep the audio honest, before any voice is recorded and before any playback exists in lessons: where clips live, how each is described,
and the automatic checks that stop a wrong, stale, unlicensed, unreviewed or oversized clip from reaching the app. **A1 plays nothing.**

## 2. Scope and exclusions

**In scope**
- The `audio-src/` layout, `voices.json` and `manifest.json` schemas with their rules.
- `npm run audio:build` (generates the registry from the approved clips), `audio:check` (CI), `audio:report` (coverage).
- A built-in reader for the M4A header (duration, codec, channels, sample rate), with no new dependency.
- Checks: file and format, duration, stale transcript, unknown content id, id reuse, rights and review fields, **no master-recording files in the repository**, size budget, **letter clips blocked until D2 is approved**.
- A seeded manifest with the entries that can be derived from the content (111 item words, status `scripted`), and the coverage report.
- Tests, a CI step, documentation (`docs/audio-authoring.md`).

**Not in A1**
- Any playback, any `AudioManager`, `SpeakerButton`, settings or lesson change (that is A2 and A3).
- Any recording, any real or synthetic voice clip in `audio-src/`, any text-to-speech.
- Any change to `content-src/`, the content database, the lesson engine, progress rules or migrations.
- Letter-pronunciation clips or their wording (D2 deferred); sound effects (D6); anything for M5.
- A new dependency, or a change to the audio configuration decided in A0.

## 3. Layout (as in the M4 plan, section 3.2)

```
audio-src/
  voices.json                  voice identities and their rights records
  mr-IN/
    manifest.json              every planned or recorded clip
    narrator/  *.m4a           approved production clips only (empty today)
    gajju/     *.m4a
    scripts/   *.md            recording scripts (not bundled)
src/audio/generated/mr-IN.ts   GENERATED registry of APPROVED clips (committed; empty today)
test-support/audio/            synthetic SILENT fixtures for tests only (never bundled)
```

**Clip ids** are `<language>/<voice>/<kind>/<key>`, for example `mr-IN/narrator/item-word/numbers.1`. The **file name** is the id without the language, slashes turned into dots:
`narrator/item-word.numbers.1.m4a`. Kinds allowed: `item-word`, `item-letter` (blocked by D2), `lesson-title`, `prompt`, `cheer`, `retry`, `finish`. Ids are never reused or renamed.

## 4. The schemas (proposed; validated with Zod like the content)

### `voices.json`
Per voice: `id` (`narrator`, `gajju`), `role`, `language`, `artist` (credit text the artist agreed to, or `null` until cast), `contractRef` (a reference number, never the contract itself), `consent` (date), `rights`
(`"owner-assigned" | "exclusive-licence"`), `noVoiceTraining: true` (the clause required by the handover document). A voice with `artist: null` can have **no clip beyond `scripted`**.

### `manifest.json` header
`schemaVersion`, `language`, `budget` (`maxTotalBytes`, `maxClipBytes`), `format` (`codec: "aac-lc"`, `channels: 1`, `sampleRate: 48000`),
`decisions.letters` (`status: "deferred" | "approved"`, and when approved the educator's `convention` and `approvedBy`, `date`).

### A clip entry
| Field | Meaning |
|---|---|
| `id`, `voice`, `kind`, `file` | identity and the file under `audio-src/<language>/<voice>/` (absent until recorded) |
| `transcript` | exactly what is said, in Devanagari |
| `source` | what the transcript must match: `{type:"item", id, text}` (the item's name today), `{type:"lesson", id, title}` (the written title), or `{type:"free"}` for prompts and Gajju lines |
| `status` | `scripted → recorded → technical-ok → pronunciation-reviewed → educator-reviewed → approved` |
| `durationMs`, `bytes`, `sha256` | measured from the file by the tool, not typed by hand |
| `recordedAt`, `masterSha256` | the link to the private master backup (the master itself is not in the repository) |
| `review` | `pronunciation: {by (role), date, ok}`, `educator: {by, date, ok}`, `ownerApprovedAt` |

Only `approved` clips go into the registry. A clip may carry a `note` for the reviewers.

## 5. The checks (`audio:check`, run in CI)

Each failure lists the clip id and the reason.

| # | Rule | Fails when |
|---|---|---|
| 1 | Schema | a field is missing, misspelt or of the wrong type |
| 2 | Ids | an id repeats, breaks the pattern, or its file name does not match the id |
| 3 | File exists | a clip with status `recorded` or later has no file, or a file has no manifest entry |
| 4 | **Format** | the file is not an M4A with one AAC-LC track, mono, 48 kHz (read from the header) |
| 5 | **Duration and size** | the header duration differs from the manifest by more than 50 ms, the file is empty, over `maxClipBytes`, or the manifest bytes or hash differ from the file |
| 6 | **Stale transcript** | `source` says the item's name or the lesson's title and the **current content** says something else (a word was edited after it was recorded) |
| 7 | **Content link** | a clip refers to an item or lesson that no longer exists in `content-src/` |
| 8 | **Rights** | the voice has no `artist`, `contractRef`, `consent` and `noVoiceTraining`, or a clip beyond `scripted` has no `recordedAt` and `masterSha256` |
| 9 | **Review** | `approved` without all of: technical ok, native-speaker pronunciation review, educator review and owner approval; or a reviewer entry with `ok: false` |
| 10 | **Letters (D2)** | any `item-letter` clip is beyond `scripted` while `decisions.letters.status` is not `approved` |
| 11 | **No masters in the repository** | a `.wav`, `.aif`, `.aiff`, `.flac`, `.caf` or `.w64` file exists under `audio-src/`, or anywhere outside `assets/spikes/` and `test-support/` |
| 12 | **Size budget** | the approved clips together exceed `maxTotalBytes` (the cap, 4 MB until the pilot sets the real figure) |
| 13 | **Registry is current** | the committed `src/audio/generated/<language>.ts` differs from what `audio:build` would write (drift) |
| 14 | **Only approved clips are registered** | the registry lists a clip that is not `approved`, or lacks one that is |

`audio:report` prints, per kind, **expected, scripted, recorded, approved** (the expected list is derived from the content: 111 item words, 25 lesson titles; fixed prompts and Gajju lines are counted once authored), the total bytes against the cap, and which lessons are fully covered.

## 6. The generated registry

`src/audio/generated/mr-IN.ts` holds, for each approved clip, one literal `require` (Metro needs them) and its metadata (voice, kind, duration), in a fixed shape that the build can read back as text, as the artwork registry does. It is **empty today** (no clip is approved). It is generated, never edited by hand, and checked for drift (rule 13). A2 reads it; A1 does not load it anywhere.

## 7. The M4A header reader (no dependency)

A small module reads the boxes (`ftyp`, `moov`, `mvhd`, `trak`, `mdia`, `mdhd`, `stsd` and the `mp4a` / `esds` entry) to get duration, sample rate, channel count and codec. It **cannot prove the audio decodes**; that is stated in its documentation, and a decode failure at runtime is handled by the manager (A2: silent, never blocks a lesson). The reader is tested against:
- a **real AAC-LC `.m4a` of pure silence** made once with the encoder available here (`ffmpeg`), committed under `test-support/audio/`, clearly named as a silent test fixture, **not voice and never bundled**;
- hand-built header bytes in the tests for every failure (stereo, wrong rate, other codec, truncated, not an MP4, duration mismatch).
CI does not need `ffmpeg`; only the one-time fixture creation does.

## 8. Seeding and documentation

- `manifest.json` is seeded by `audio:build --seed` from the content with the **111 item-word entries** (`status: scripted`, transcript = the item's name, no file). It contains **no letter clip** (D2) and **no invented prompt wording** (the educator writes those).
- `docs/audio-authoring.md`: how to add a clip, the status workflow, how to approve one, how the checks fail, how the handover document connects.
- `docs/audio-handover.md` and the recording brief are unchanged.

## 9. Tests (all in CI)

- Manifest schema: every rule above has a test that fails with the exact message; each check is **mutation-checked** (disable the check, a test fails).
- The header reader on the real silent fixture and on the hand-built failures.
- Stale transcript: edit an item name in a copied content source and see rule 6 fail; delete an item and see rule 7 fail.
- Rights and review rules, including the D2 gate (a letter clip beyond `scripted` fails; passing needs an approved letter decision).
- No-masters rule: a temporary WAV under `audio-src/` fails; one under `assets/spikes/` passes.
- Registry generation: deterministic; drift detected; only approved clips; empty today.
- Size budget: exceed it and the check fails; coverage report numbers.
- The existing suite stays green; the **normal bundle size does not change** (A1 adds nothing the app loads) and the developer-tools guard still passes.

## 10. Acceptance criteria for A1

1. `audio:build`, `audio:check` and `audio:report` exist, run in CI, and pass on the seeded manifest (zero approved clips).
2. Every rule in section 5 has a test showing it fails when it should, and mutation checks prove the tests are not vacuous.
3. A clip cannot reach the registry unless it is `approved` with rights, review and master-link fields complete; letters are blocked until D2 is approved.
4. No master-recording file can enter the repository unnoticed.
5. The M4A reader works on a real encoder's output and rejects each wrong format.
6. **No application code changes:** nothing in `src/features`, `src/domain`, `src/data`, `src/content`, `content-src/`, `assets/content/`, migrations or i18n; no new dependency; no playback; the normal bundle is byte-for-byte the same size.
7. No production audio, no synthetic voice, no text-to-speech anywhere in `audio-src/`.
8. Typecheck, lint, format and all tests pass; the report states implemented, tested, device-tested (none expected: A1 has no device behaviour) and not verified separately.
9. The owner reviews the A1 report and approves A2 separately. **A2 does not start otherwise.**

## 11. Files expected to change or be created

**New:** `audio-src/voices.json`, `audio-src/mr-IN/manifest.json` (and empty `narrator/`, `gajju/`, `scripts/`), `src/audio/generated/mr-IN.ts`, `scripts/audio/` (build, check, report, M4A reader, schema), `test-support/audio/` (silent fixture and builders), `__tests__/audio/`, `docs/audio-authoring.md`, `docs/MILESTONE_4_A1_REPORT.md`.
**Changed:** `package.json` (three scripts), `.github/workflows/ci.yml` (one step), `docs/HANDOFF.md`, `docs/decisions.md`, `docs/MILESTONE_4_PLAN.md` (status).
**Not changed:** everything listed under "Not in A1".

## 12. Risks

| Risk | Handling |
|---|---|
| The header check cannot prove a file decodes | Stated plainly; the real-device pilot (A3) and the runtime guard (A2) cover decoding |
| The transcript in the manifest and the real recording differ (the artist says something else) | Caught by the native-speaker review step, not by tooling; the transcript is what was approved |
| A lesson title is spoken as "स्वर एक" but written "स्वर १" | The title clip's `source` stores the **written** title; the spoken form is the transcript; the check compares only the written title |
| Seeded entries imply words are final | They are `scripted` only; the pronunciation sheet still has to approve each word |
| Rules that block progress by accident | Each rule's message names the clip and the fix; the report shows what is missing, not only errors |

## 13. Decisions needed for A1

| # | Decision | Recommendation |
|---|---|---|
| 1 | Approve the schema and the 14 checks as written | Yes |
| 2 | Size cap `maxTotalBytes` 4 MB and `maxClipBytes` 150 KB until the pilot measures real durations | Yes |
| 3 | Seed only the 111 item words (no letters, no prompts) | Yes |
| 4 | A `real silent AAC fixture` committed under `test-support/` for the reader tests | Yes |
| 5 | Master-type file ban across the repository except `assets/spikes/` and `test-support/` | Yes |

**Waiting for the owner's approval of this plan. Nothing is implemented.**
