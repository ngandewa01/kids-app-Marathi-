# M4 phase A1 plan: audio asset tooling and manifest

Revision 3. **Status: IMPLEMENTED, PENDING OWNER ACCEPTANCE (2026-12-03; see `MILESTONE_4_A1_REPORT.md`).** Original status: planned, awaiting implementation approval. The owner has **approved this plan and its design decisions (section 14)**; that does **not** authorise implementation.
**This plan was documentation only when written; A1 was then implemented under the owner's authorisation (`decisions.md` A65). Implementation notes: the `promote` command takes `<assetId> <revision> <candidate-file>`; one extra test-only fixture (`quiet-noise-aac-mono-48k.m4a`) exists because silence encodes below the 48 kbps floor.**
Parent plan: `MILESTONE_4_PLAN.md`. Related: `MILESTONE_4_A0_REPORT.md`, `audio-handover.md`, `audio-recording-brief.md`, `audio-pronunciation-review.md`.

## 0. Approval boundary and the A0 acceptance gate

- **This plan and its ten design decisions are approved by the owner** (section 14). **Implementation is NOT authorised.** A1 stays "planned, awaiting implementation approval".
- **A0 acceptance gate (the owner's wording):** before A1 implementation the owner must **explicitly confirm** the A0 no-auto-resume requirement. The required evidence is:
  - **T7** call interruption: **3 of 3** passes;
  - **T8** alarm interruption: **3 of 3** passes;
  - **T9** other-app interruption: **3 of 3** passes;
  - **all three tests passed with the same selected strategy.**
- **This confirmation is not inferred** from any repository status, report or earlier summary. What the repository holds today is recorded honestly in `MILESTONE_4_A0_REPORT.md`: one T7 run read from a report text (strategy S1, pass); the remainder is the owner's earlier statement ("all pass") without report text. **That is not the owner's formal confirmation of the gate**, and nothing in this plan treats A0 as accepted.
- **Authorisation needed, in order:** (1) the owner explicitly confirms A0 acceptance against the evidence above; (2) the owner explicitly authorises A1 implementation. **A2 and production recording work do not start from either.**
- Nothing here changes the curriculum, the content database, the lesson engine, progress persistence, lesson screens or parent settings.

## 0.1 Safeguards required by the owner

1. **Human approval is explicit and auditable.** Every approval value (technical, pronunciation, educator, production) is written by a person in a reviewed commit and carries a **reference to the owner's private approval record** (`approvalRef`, `reviewRef`), a role and a date. The tooling never grants or changes an approval status (this includes `audio:promote`). A manifest `history` list is **append-only** (section 3.2) and `audio:check --base <git-ref>` fails if history entries or approved hashes were removed or altered compared with the base branch.
2. **Revision history and hashes are preserved when a recording is replaced.** A superseded revision keeps its entry and its hash (only its file leaves the repository). Nothing is deleted from the ledger.
3. **A production asset is never silently replaced.** An approved revision is **immutable**: its file, hash and approval cannot change; the only way to change what the app plays is a new, separately approved revision and a recorded change of `currentRevision` (with `approvalRef`) in the history. A changed hash with no new revision fails the check.
4. **`zxx` is reserved for genuinely language-neutral audio**: only category `effect` (and non-verbal sounds), with no transcript. Any asset that has a spoken transcript must use its real locale; the check fails otherwise.
5. **A3 pilot measurements decide the final encoding and size budgets.** The format profile and the 150 KB / 4 MB caps are provisional engineering caps, subject to A0 and A3 validation, not confirmed production guarantees.
6. **No masters, personal recording data or private contracts in the repository.** The schema is strict (no free-text fields), and a scan rejects strings that look like an email address, telephone number or URL anywhere in `audio-src/` metadata. Only reference numbers and hashes appear.

## 1. Objective

A reliable, maintainable system for managing **approved** recordings, so the app can only ever play audio that a native speaker and an educator approved, that the owner has the rights to, and that matches the text on screen.
It must support narrator recordings, Gajju's dialogue, future character voices, future sound effects, several language packs, and offline playback from files packaged in the app. Audio stays separate from the curriculum.

**A1 plays nothing.** It delivers the data model, the checks and the generated registry that A2 (the audio manager) and A3 (lesson integration) will use.

## 2. Asset IDs

### 2.1 Grammar

`<locale>.<speaker>.<category>.<key>`

| Part | Meaning | Rules |
|---|---|---|
| `locale` | The language and region of what is said: `mr-IN` today. **Language-neutral sounds use `zxx`** (the standard code for "no linguistic content"), for example effects | BCP 47 style, `[a-z]{2,3}(-[A-Z]{2})?` |
| `speaker` | Who: `narrator`, `gajju`, later `mithu`, `chintu`, `gauri`; non-speech effects use `fx` | lower-case, `[a-z][a-z0-9-]*`; listed in `voices.json` |
| `category` | The content type: `word`, `letter`, `title`, `prompt`, `reaction`, `effect` | a fixed list, extendable by schema change |
| `key` | The **semantic content id**: the stable id of what is said | `[a-z0-9][a-z0-9._-]*` (content ids contain dots, so the first three parts are fixed and everything after the third dot is the key) |

Examples:

| Asset id | What it is |
|---|---|
| `mr-IN.narrator.word.numbers.1` | The narrator saying the word for item `numbers.1` |
| `mr-IN.narrator.word.swar.a` | The example word of the letter अ (the item name) |
| `mr-IN.narrator.letter.swar.a` | The letter itself (**blocked until decision D2 is approved**) |
| `mr-IN.narrator.title.swar-01` | The spoken title of lesson `swar-01` |
| `mr-IN.narrator.prompt.pick-name` | A fixed instruction |
| `mr-IN.gajju.reaction.correct.a` | One variant (`a`, `b`, `c`) of Gajju's cheer for a right answer |
| `mr-IN.gajju.reaction.finish.three-stars` | Gajju's line for a three-star finish |
| `zxx.fx.effect.soft-tap` | A language-neutral effect (future; D6 defers production effects) |

### 2.2 Rules

- **IDs are logical, never positional and never paths.** They come from content ids and meaning (`correct.a`, `three-stars`), not from array positions, folder names or file names. Reordering content or moving files changes no id.
- **An id is never reused for a different meaning and never renamed.** If the thing said changes meaning (a new item), it is a new content id and therefore a new asset id.
- Variants of one purpose (`correct.a`, `correct.b`) are separate assets; adding or removing one never renumbers the others.
- **The id does not carry the recording version.** Versions are *revisions* of one asset (next section).

### 2.3 Replacing a recording without breaking the application

The application refers **only to the asset id**. Each asset has an ordered list of **revisions**; the generated registry points the id at the **current approved revision**.

1. A better take of `mr-IN.narrator.word.swar.a` is recorded: it becomes **revision 2** of the same asset id (`status` still pending).
2. It goes through review and approval like any recording.
3. When revision 2 is approved, `currentRevision` is changed from 1 to 2 in the manifest. The registry now resolves the same id to the new file. **No code, no content and no screen changes.**
4. Revision 1 stays in the manifest as `superseded` (its hash is kept for the record); **its file is removed from the repository** (the master is in the private backup). If revision 2 is later rejected or must be withdrawn, setting `currentRevision` back to 1 requires restoring that file from the backup; the check refuses a `currentRevision` whose file is missing.
5. File names carry the revision (`…r2.m4a`) so two revisions never collide, but the app never sees file names.

If the **words change** (the item's name is edited), the stale-transcript check fails until a new revision with the new transcript is approved: a recording can never silently disagree with the text on screen.

## 3. Manifest design

### 3.1 What goes where

| In the manifest (committed, checked by tools) | In external recording-management records (the owner's private records; `audio-handover.md`) |
|---|---|
| Asset id, locale, speaker, category, the content link, the transcript | Contracts, releases, consents, invoices, artist personal and payment details |
| Per revision: file path, format and codec, duration, size, **content hash**, recording version, status | The master recordings, the studio's session files, take sheets |
| Pronunciation, educator and technical review **status, reviewer role, date, ok/not ok** | Reviewers' written notes and discussions, the pronunciation sheets as filled in |
| **References**: contract reference number, recording batch id, the **master's SHA-256** (link to the private backup) | The documents those references point to |
| Which profiles (pilot, release) require the asset | Release notes and which app version shipped which set |

The manifest holds **no personal data** and no contract terms. Credits appear only as agreed text in `voices.json`.

### 3.2 Types (TypeScript, validated with Zod at build time, like the content)

```ts
type AssetId = string; // grammar in 2.1

type ReviewStatus = 'pending' | 'approved' | 'rejected';

type Revision = {
  revision: number;                 // 1, 2, 3 ...
  status: 'planned' | 'recorded' | 'in-review' | 'approved' | 'rejected' | 'superseded';
  file: string | null;              // path under audio-src/; present only for approved production files
  format: { container: 'm4a'; codec: 'aac-lc'; channels: 1; sampleRate: 48000; bitrateKbps: number } | null;
  durationMs: number | null;
  bytes: number | null;
  sha256: string | null;            // of the production file (or of the candidate while it is not in the repository)
  recording: { recordedAt: string; batchRef: string; masterSha256: string } | null;
  review: {
    technical: { status: ReviewStatus; checkedAt: string | null };
    pronunciation: { status: ReviewStatus; reviewerRole: string | null; date: string | null; reviewRef: string | null };
    educator: { status: ReviewStatus; reviewerRole: string | null; date: string | null; reviewRef: string | null };
  };
  approval: { status: ReviewStatus; approvedByRole: string | null; date: string | null; approvalRef: string | null };
  rights: { contractRef: string | null };
};

type Asset = {
  id: AssetId;
  locale: string;                   // must equal the id's first part
  speaker: string;                  // must be in voices.json
  category: 'word' | 'letter' | 'title' | 'prompt' | 'reaction' | 'effect';
  source: { type: 'item'; itemId: string; text: string }       // text must equal the content's current name
        | { type: 'lesson'; lessonId: string; title: string }  // the WRITTEN title; the spoken form is the transcript
        | { type: 'free' };                                     // prompts, reactions, effects
  transcript: string | null;        // exactly what is said (null for non-speech)
  requiredIn: ('pilot' | 'release')[];
  currentRevision: number | null;   // the revision the registry will use; null until one is approved
  revisions: Revision[];
  /** Append-only audit trail: approvals, current-revision changes, supersessions, rejections. Never edited or removed. */
  history: { at: string; action: 'approved' | 'current-changed' | 'superseded' | 'rejected'; revision: number; byRole: string; ref: string }[];
};
```

### 3.3 Example (nothing is approved)

```json
{
  "schemaVersion": 1,
  "locale": "mr-IN",
  "format": { "container": "m4a", "codec": "aac-lc", "channels": 1, "sampleRate": 48000 },
  "budget": { "maxClipBytes": 150000, "maxTotalBytes": 4000000 },
  "decisions": { "letters": { "status": "deferred" } },
  "assets": [
    {
      "id": "mr-IN.narrator.word.numbers.1",
      "locale": "mr-IN",
      "speaker": "narrator",
      "category": "word",
      "source": { "type": "item", "itemId": "numbers.1", "text": "एक" },
      "transcript": "एक",
      "requiredIn": ["pilot", "release"],
      "currentRevision": null,
      "revisions": [
        {
          "revision": 1,
          "status": "planned",
          "file": null, "format": null, "durationMs": null, "bytes": null, "sha256": null,
          "recording": null,
          "review": {
            "technical":     { "status": "pending", "checkedAt": null },
            "pronunciation": { "status": "pending", "reviewerRole": null, "date": null, "reviewRef": null },
            "educator":      { "status": "pending", "reviewerRole": null, "date": null, "reviewRef": null }
          },
          "approval": { "status": "pending", "approvedByRole": null, "date": null, "approvalRef": null },
          "rights": { "contractRef": null }
        }
      ],
      "history": []
    }
  ]
}
```

**Defaults are never approvals** (and seeding creates metadata only: no recording, no file, no fake production audio). Every status starts `planned`/`pending`; tooling never writes `approved`. An approval exists only because a person edited the manifest, and the edit is a reviewed commit.
The check refuses an `approved` revision whose review, approval or rights fields are empty.

### 3.4 `voices.json`
Per speaker: `id`, `role`, `locale`, `artistCredit` (the text the artist agreed to, or `null` until cast), `contractRef` (reference only), `consentDate`, `rights` (`owner-assigned` or `exclusive-licence`), `noVoiceTraining: true`. A speaker without these can have no revision beyond `planned`.

## 4. Directory structure and stages

| Stage | Location | In the repository? | Controlled by | Gate to the next stage |
|---|---|---|---|---|
| 1. **Original masters** (studio WAV, session files) | The studio, plus the owner's private backup | **No, never** | Studio and owner | Delivered with a checksum list; owner verifies and backs up |
| 2. **Working recordings** (conversions, edits, candidates) | `audio-work/working/` on a developer's machine | **No** (git-ignored) | Engineering | Technical check passes |
| 3. **Reviewed recordings** (pronunciation and educator review) | `audio-work/reviewed/` locally; the **review status is recorded in the manifest** with the candidate's hash | **No** (file); **yes** (the status entry) | Reviewers, owner | Pronunciation and educator `approved` |
| 4. **Approved production recordings** | `audio-src/<locale>/<speaker>/<category>/<key>.r<N>.m4a` | **Yes, only these** | Owner's approval, committed | Production approval recorded |
| 5. **Application-ready assets** | The same approved files, referenced from the generated `src/audio/generated/<locale>.ts` (no second copy; the app bundler reads the files in `audio-src/`) | Yes (generated registry) | Generated | Registry matches the files (drift check) |
| Manifest and tooling | `audio-src/<locale>/manifest.json`, `audio-src/voices.json`, `scripts/audio/` | Yes | Engineering | CI checks |
| Test fixtures | `test-support/audio/` (silent fixtures only) | Yes, **never bundled** | Engineering | n/a |
| Developer test tones (A0) | `assets/spikes/` | Yes, developer builds only | n/a | Guarded out of normal builds |

The manifest is the ledger for every stage; **only stage 4 files are in the repository.** A candidate not yet in the repository is identified in the manifest by its hash, and a local-only mode of the check (`--work`) compares `audio-work/` with it.

## 5. Tooling and the build flow

### 5.1 Commands (proposed)

| Command | Does |
|---|---|
| `npm run audio:seed` | Creates `planned` entries from the content (111 item words, 25 lesson titles). **No letters (D2), no invented prompt wording.** Idempotent; never changes an existing entry |
| `npm run audio:promote -- <assetId> <candidate>` | Copies a candidate whose approvals a person has **already recorded** into `audio-src/`, measures duration, size and hash from the file and writes only those **technical** fields. **It never grants approval and never changes any approval, review or history value or status**; if they are not already recorded, it refuses |
| `npm run audio:build` | Generates the **deterministic registry** from approved current revisions |
| `npm run audio:check [-- --profile pilot\|release] [-- --work] [-- --base <git-ref>]` | All validations below. CI runs the default profile; release builds run `--profile release` |
| `npm run audio:report` | Coverage: per category and per profile, expected, planned, in review, approved; total bytes against the budget; which lessons are fully covered |

### 5.2 Validations (`audio:check`; rules 19 to 21 added by the owner's safeguards)

| # | Rule | Fails when |
|---|---|---|
| 1 | **Schema** | any field is missing, misspelt or the wrong type (strict) |
| 2 | **Id grammar and consistency** | an id breaks the grammar; its locale or speaker disagrees with the fields; the speaker is not in `voices.json` |
| 3 | **Duplicate ids** | two assets share an id |
| 4 | **Missing files** | an approved current revision has no file |
| 5 | **Unreferenced files** | a file under `audio-src/` belongs to no manifest revision (an orphan, or a superseded revision whose file should be gone) |
| 6 | **Hashes** | the file's SHA-256 differs from the manifest; or a registry hash differs |
| 7 | **Supported format** | the header is not an M4A with one AAC-LC track, mono, 48 kHz |
| 8 | **Duration and size limits** | duration differs from the manifest by more than 50 ms; a file is empty or over `maxClipBytes`; the total of current approved files exceeds `maxTotalBytes` |
| 9 | **Unapproved recordings** | any file for a revision that is not `approved`, or an `approved` revision lacking technical, pronunciation, educator **and** production approval, reviewer role, date and contract reference |
| 10 | **Stale transcript** | the content's current item name or lesson title differs from the `source` text |
| 11 | **Content link** | the item or lesson no longer exists in `content-src/` |
| 12 | **Rights** | the speaker lacks artist credit, contract reference, consent or the no-training flag |
| 13 | **Letters (D2)** | any `letter` asset is beyond `planned` while `decisions.letters` is not `approved` |
| 14 | **Masters and tones banned** | a master-type file (`.wav .aif .aiff .flac .caf .w64`) is anywhere in the repository except `assets/spikes/` and `test-support/`; or any file in `audio-src/` equals the hash of a developer tone or a test fixture |
| 15 | **Current revision** | `currentRevision` names a revision that is not `approved`, or is missing its file |
| 16 | **Required assets (profiles)** | with `--profile pilot` or `release`, an asset whose `requiredIn` includes that profile is not approved and valid. **This fails the release build when a required approved asset is missing or invalid** |
| 17 | **Registry is deterministic and current** | the committed `src/audio/generated/<locale>.ts` differs from what `audio:build` writes; or it lists a non-approved revision or omits an approved one |
| 18 | **Registry matches the packaged assets** | in the exported app bundle, the audio files present (by hash) differ from the registry's list (section 8) |
| 19 | **Immutability and history** | an approved revision's file, hash or approval fields differ from the base ref; a history entry was removed or changed; or `currentRevision` changed without a matching history entry and `approvalRef` |
| 20 | **`zxx` reserved** | an asset with locale `zxx` has a spoken transcript, or a non-effect category |
| 21 | **No personal or private data** | any manifest or voices string looks like an email address, telephone number or URL; or a free-text field exists |

Each message names the asset id, the rule and the fix.

### 5.3 The generated registry (deterministic)

`src/audio/generated/<locale>.ts` (committed; empty until a clip is approved) contains, sorted by asset id: one literal `require` per approved current revision (Metro needs literals), and `{ speaker, category, revision, durationMs, sha256 }`. No timestamps, no machine paths, fixed formatting: **building twice, on any machine, gives identical bytes.**
A header line carries an **`audioPackVersion`**: the SHA-256 of the sorted list `(assetId, revision, sha256)`. It changes only when the approved set changes, so it can drive cache invalidation or pack updates later.
The app resolves `assetId → source` through the registry. It never builds a path.

### 5.4 Flow

```
studio masters (outside) ─► working (local) ─► technical check ─► review (statuses in manifest)
   ─► production approval recorded by a person ─► audio:promote (copy + measure) ─► commit audio-src + manifest
   ─► audio:build (registry) ─► audio:check (CI) ─► app export ─► bundle guard (registry == packaged assets)
```

## 6. Recording and approval workflow

Recording → review → pronunciation approval → technical validation → production approval → packaging.

| Step | Who | Recorded in the manifest as | External record |
|---|---|---|---|
| 1. Script approved | Educator and owner (pronunciation sheet) | `transcript`, `planned` | The filled review sheet |
| 2. Recorded | Voice artist, per the brief | `recorded`, `recording.{recordedAt,batchRef,masterSha256}` | Take sheet, masters, backup, contract |
| 3. Technical validation | Engineering (tool) | `review.technical` | n/a |
| 4. **Native-speaker pronunciation review** | A native Marathi speaker | `review.pronunciation` ok or not | Reviewer's notes |
| 5. **Educator review** (pronunciation convention, scripts, tone) | A qualified Marathi educator (D2 is deferred until one is identified; **no letter clip proceeds without that approval**) | `review.educator` | The signed sheet |
| 6. Production approval | Owner | `approval` | n/a |
| 7. Packaging | `audio:promote`, `audio:build` | file, hash, registry | Release note |

Masters and private backups stay outside the repository (`audio-handover.md`); the manifest keeps only the master's hash and the contract and batch references. A rejected revision stays in the ledger as `rejected` with its reviewer's role and date.

## 7. Formats, size and performance

- **Format:** AAC-LC in `.m4a`, **mono, 48 kHz, about 64 kbps** (the bitrate is confirmed by a listening test of the A3 pilot at 48, 64 and 96 kbps). The check accepts a recorded bitrate range of 48 to 96 kbps.
- **Budgets (caps to design against, not estimates):** at most 150 KB per clip and 4 MB of approved audio per language pack. The earlier estimates (about 1.8 to 3.2 MB at 64 kbps) rest on **assumed durations**; **they are not confirmed until the A3 pilot recordings are measured**, and the caps are then confirmed or changed.
- **Packaging:** the approved files are bundled into the app as ordinary assets (no separate copy, no network, offline by construction). One registry per locale.
- **Lazy loading:** the registry module is loaded only when a lesson opens (like the content code), so the first screen is unaffected; a test already guards the start-up path. Which clips to preload per step is A2/A3 work.
- **Change detection:** every revision has a SHA-256; CI detects any file that changed without a manifest change; `audioPackVersion` summarises the approved set.
- **Further language packs:** a new locale is a new folder `audio-src/<locale>/` with its own manifest and registry, using the same id grammar and schema; voices are per locale; language-neutral effects use `zxx`. No code change in the tools. How a pack is delivered after launch (download) is outside A1.

## 8. Testing and CI

**Unit tests:** the id grammar (valid and invalid); the schema (each field); every rule 1 to 17 with a test that shows it fails with the exact message; **mutation checks** (disable a rule and a test must fail); `audio:seed` idempotence; `audio:promote` writes only technical fields and refuses without recorded approvals.
**Fixture tests:** the M4A reader on a **real AAC-LC silent file** made once with the encoder available in this environment, committed under `test-support/audio/` (silence, never a voice); and on hand-built headers for each failure (stereo, wrong rate, other codec, truncated, not an MP4, wrong duration).
**Deterministic-build tests:** build twice and compare bytes; shuffle the manifest order; change nothing and see no diff; change one file's bytes and see the hash rule fail; replacing a recording (revision 2) changes the registry entry and `audioPackVersion` and **nothing else**.
**Replacement test:** revision 1 to 2 keeps the asset id; the content, the content database and the screens are untouched.
**Production-bundle guards:** the existing guard (markers `AUDIO_A0_PANEL`, `spike-a0-tone`) stays; a new hash-based guard checks that **no file in the exported normal bundle equals a developer tone or a test fixture**, and that the bundle's audio files equal exactly the registry's list (rule 18). Both controls are checked (a bad file is detected; a good bundle passes).
**Fixtures cannot reach production:** fixtures live only in `test-support/audio/` (not imported by any app file; a test asserts no `src/` file imports from `test-support`), and rule 14 rejects their hashes in `audio-src/`.
**CI:** a step after `content:check`: `npm run audio:check` (default profile) and the drift check; a release workflow runs `audio:check --profile release`. With zero approved clips today the registry is empty and CI passes; the normal bundle size does not change.

## 9. Compatibility

Unchanged: Expo and React Native, TypeScript, the local-first and offline operation, the existing content database and lesson engine, the artwork registry, progress persistence, lesson screens, parent settings, the A0 audio configuration (duck, silent switch, S1 guard). **No new dependency.** The tooling reads `content-src/` read-only to derive and check transcripts.

## 10. Consistency review against A0 and the audio documents

| Document | Finding | Action (when A1 is approved) |
|---|---|---|
| `MILESTONE_4_A0_REPORT.md` | The guard and config in A0 concern playback only; A1 touches none of it. The report's evidence levels (E and O) are preserved | none |
| `audio-handover.md` | Consistent: masters outside; manifest holds the master hash and contract **reference** only; promote step = "approved clips only"; **no master-type files** (rule 14); backup duties unchanged | add the asset-id grammar and `audio:promote` to its section 3 |
| `audio-recording-brief.md` | **Inconsistent naming:** it asks for files named like `item-word.numbers.1.wav`. The new ids are `mr-IN.narrator.word.numbers.1` | change the naming to the new ids when approved |
| `MILESTONE_4_PLAN.md` section 3 | Uses the older id form (`mr-IN/narrator/item-word/swar.a`) and clip statuses (`scripted…approved`) and file names | align to this plan's grammar and revision statuses |
| `audio-pronunciation-review.md` | Item ids are content ids: unchanged and compatible; Part D prompt ids use a different pattern | align prompt ids to `prompt.<key>` |
| D2 (deferred) | Letters stay blocked by rule 13 | none |
| D6 (effects deferred) | `zxx.fx.effect.*` is reserved in the grammar; no effect entries are created | none |

## 11. Expected files

**New:** `audio-src/voices.json`; `audio-src/mr-IN/manifest.json` (seeded, nothing approved); empty `audio-src/mr-IN/{narrator,gajju}/`; `src/audio/generated/mr-IN.ts` (empty); `scripts/audio/` (schema, id grammar, M4A reader, seed, promote, build, check, report); `test-support/audio/` (silent fixture, builders); `__tests__/audio/`; `.gitignore` entry for `audio-work/`; `docs/audio-authoring.md`; `docs/MILESTONE_4_A1_REPORT.md`.
**Modified:** `package.json` (scripts only), `.github/workflows/ci.yml` (one step, and the release check), `scripts/assert-no-dev-tools.mjs` (hash guard), `docs/{HANDOFF,decisions,MILESTONE_4_PLAN,audio-handover,audio-recording-brief,audio-pronunciation-review}.md` (alignment).
**Not touched:** `src/features`, `src/domain`, `src/data`, `src/content`, `content-src/`, `assets/content/`, migrations, `src/i18n`, parent settings, lesson screens.

## 12. Acceptance criteria

1. The commands in 5.1 exist; `audio:check` and the drift check run in CI and pass on the seeded manifest (no approved clip).
2. Every rule in 5.2 has a test showing it fails when it should; mutation checks prove the tests are not vacuous.
3. Nothing reaches the registry unless the current revision is `approved` with the complete review, approval, rights and master-link fields; the tooling never writes an approval.
4. Replacing a recording (a new revision) leaves every asset id and every reference unchanged, and the registry and `audioPackVersion` change only for that asset.
5. The registry build is byte-identical across runs and machines; it equals the packaged assets (rule 18); a missing or invalid required asset fails the `pilot` and `release` profiles.
6. Developer tones and test fixtures cannot be in `audio-src/` or in a normal bundle (two-way control verified).
7. No master-type file can enter the repository unnoticed.
8. No application code changes, no new dependency, no playback, no real or synthetic voice, the normal bundle byte-for-byte the same size.
9. Typecheck, lint, format and all tests pass; the A1 report separates implemented, tested, device-tested (none expected) and not verified.
10. The owner reviews the A1 report and approves A2 separately.

## 13. Risks

| Risk | Handling |
|---|---|
| The M4A header check cannot prove the audio decodes | Stated plainly; the A2 runtime guard keeps a bad clip from blocking anything; the A3 pilot decodes real clips on the phone |
| The transcript says one thing and the artist recorded another | Caught by the native-speaker review, not by tooling; the approved transcript is the record |
| Candidates not in the repository can be lost | The manifest keeps their hashes; the private backup holds the masters; `--work` compares local candidates |
| The manifest becomes large and slow to edit by hand | Seeded by tooling; `audio:promote` writes technical fields; reports show only what is missing |
| ID grammar mistakes are hard to undo | Reviewed by the owner before any asset is created; ids are validated and never renamed |
| Size estimates mistaken for facts | Marked estimates only; caps are enforced; confirmed after the A3 pilot |
| The A0 state differs from the owner's reading | Section 0: A1 needs the owner's own confirmation of A0 and a separate approval |

## 14. Owner decisions (approved) and what remains

| # | Decision | Status |
|---|---|---|
| 1 | The asset id grammar `<locale>.<speaker>.<category>.<key>`, `zxx` only for genuinely language-neutral audio, variants as semantic suffixes | **Approved** |
| 2 | Stable asset ids with explicit recording revisions; an ordered revision list and `currentRevision`; superseded files leave the repository; hashes and history are kept | **Approved** |
| 3 | Master, working, candidate and reviewed recordings stay outside the repository (`audio-work/` git-ignored; the manifest is the ledger) | **Approved** |
| 4 | The `promote` helper, **never granting approval or changing approval status** | **Approved with restriction** |
| 5 | The manifest schema with pending and planned defaults | **Approved** |
| 6 | The format profile (AAC-LC, `.m4a`, mono, 48 kHz, about 64 kbps; 48 to 96 accepted) | **Approved, subject to validation in A0 and the A3 pilot** |
| 7 | Caps of 150 KB per clip and 4 MB per language pack | **Approved as provisional engineering caps, not confirmed production guarantees** |
| 8 | **Metadata-only seeding** (111 item words and 25 lesson titles as `planned`; no letters, no prompt wording); no fake production recordings | **Approved** |
| 9 | A silent test fixture, **strictly test and developer only** and excluded from production | **Approved with that condition** |
| 10 | Alignment of the recording brief and M4 documentation after this plan is finalised | **Approved; done in this revision's commit** |

**Still open:** the owner's explicit confirmation of the A0 no-auto-resume requirement (section 0), and the explicit authorisation to implement A1. **Neither is given.**

**Status: planned, awaiting implementation approval. Nothing is implemented.**
