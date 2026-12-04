# Milestone 4 plan: audio and narration (for owner review)

Status: **proposal. Nothing in M4 has been implemented, and no application code has been changed to write this plan.**
Every item below is one of: **Implemented** (exists today), **Proposed** (my suggestion), or **Decision** (needs your approval).
Wording in the product direction comes from the owner's M4 brief.

## 0. Summary and decision status

**Revision 3, after the owner's second review (D4, D6 to D9 decided; A0 plan written).** Documentation only; nothing in M4 has been implemented. **Milestone 3 is accepted (2026-12-03).** A0 is authorised; no later phase starts without its own approval.

| Question | Answer |
|---|---|
| Goal | A Marathi-first spoken layer on the existing lessons: a warm narrator teaches and instructs, Gajju cheers. Offline, never surprising, always replayable. |
| Lesson engine, curriculum, progress rules | **Unchanged.** Audio is a layer that follows what the screens show. |
| New dependency or migration | **None.** `expo-audio` is installed; sound settings reuse the per-child `child_settings` table. |
| Voices | **Recorded by adult human voice artists** (D1 approved). No text-to-speech or synthetic placeholder is ever shipped as production audio. |
| Estimated audio size | **Re-estimated in section 11.4: about 1.8 to 3.2 MB** depending on bitrate and on letters (D2). An estimate, not a commitment; the real figure comes from the pilot. |
| Biggest dependencies | Recorded and approved Marathi voices; the educator's letter decision (D2). |
| Phases | A0 to A4 (section 15), each with its own plan, acceptance criteria and approval checkpoint. |

### 0.1 Final decision status (D1 to D12)

| # | Decision | Status | Resolution |
|---|---|---|---|
| D1 | Voice artists | **Approved** | Adult artists for both. Narrator: warm, clear, consistent native Marathi teaching voice. Gajju: distinct, cheerful, playful, child-friendly **performance**; no reliance on artificial pitch-shifting for the character. |
| D2 | Marathi letter pronunciation | **Deferred** | A Marathi language educator decides names, sounds or both. **No letter-pronunciation clip is recorded or finalised before that.** A review sheet is prepared: `docs/audio-pronunciation-review.md`. |
| D3 | Autoplay | **Approved with clarification** | No unexpected audio on opening a screen. Narration autoplay off by default, with a parent setting. Character reactions may play after the child's interaction if enabled. Separate controls for narration, character voices and sound effects (section 9.1). |
| D4 | Where sound settings live | **Approved** | Per child, in the existing `child_settings` structure. **No migration.** Switching child profiles applies the correct child's preferences (tested in A2). |
| D5 | Audio mode | **Approved with clarification** | iOS silent switch respected. **Duck** other audio during short clips (not pause), restore the previous behaviour immediately after, stop on navigation, backgrounding, calls and headphone disconnection, **never resume automatically** (section 8). |
| D6 | Sound effects | **Approved with deferred production** | The separate sound-effects channel and parent setting stay in the architecture. **No production effects library is created or recorded in M4.** Initial effects scope: empty, or developer-only test tones. No background music, no repetitive effects. Production effects may be considered in a later milestone. |
| D7 | "Listen and pick" activity | **Deferred to M6** (Games and Activities) | Not implemented in M4. |
| D8 | In-app volume slider | **Approved: none** | The device's volume controls are used. Narration, character voices and sound effects keep separate on/off settings. |
| D9 | Master recordings | **Approved** | Masters stay **outside the repository**: the studio keeps its originals, and a separate private backup is kept under the owner's control. The repository holds only approved, production-ready audio the app build needs. Process: `docs/audio-handover.md`. |
| D10 | Budgets | **Treated as caps, not promises** | The size budget is re-derived from real sample durations after the pilot (section 11.4, 13). Latency and memory budgets are confirmed after A0. |
| D11 | Checkpoints A0 to A4 | **Approved** | Each with its own plan, acceptance criteria and approval checkpoint; none starts without approval (section 15). |
| D12 | Pilot batch | **Approved in principle** (requirement 9) | A small representative batch (about 30 clips, **no letters**) before the full recording is approved. Exact list confirmed at A3 (section 15). |

**Mandatory A0 requirement (owner): no automatic resume.** If `expo-audio` resumes playback after a call, alarm or other interruption, the audio manager must
reliably prevent it. **The requirement is not weakened to suit the library.** If the library cannot meet it, A0 reports the limitation and proposes an alternative
(section 8.2 and `docs/MILESTONE_4_A0_PLAN.md`). **D2 stays deferred** until a qualified Marathi language educator is identified and approves the pronunciation
convention; no letter clip is finalised or recorded before then.

### 0.2 Your additional requirements and where they are met

| # | Requirement | Where |
|---|---|---|
| 1 | Every production Marathi recording approved by a native Marathi speaker | 10, 11, `audio-recording-brief.md` |
| 2 | Recordings independent of curriculum data and lesson progression | 2.4, 14 |
| 3 | No network audio streaming; works offline | 7 |
| 4 | Missing or corrupt audio never blocks lesson completion | 7 |
| 5 | A clear retry or replay action where appropriate | 5.3, 7 |
| 6 | Parent-controlled master setting plus narration, character voice and sound-effect settings | 9.1 |
| 7 | A recording brief and a pronunciation approval workflow | `docs/audio-recording-brief.md`, `docs/audio-pronunciation-review.md`, 10 |
| 8 | Recalculate the size from durations, codec, bitrate and clip count; 213 clips / 2.6 MB is an estimate | 11.4 |
| 9 | A small representative pilot before the full production recording | 11.5, 15 (A3) |
| 10 | Compatible with the local-first architecture | 2, 7, 14 |

---

## 1. What exists today (verified in the repository)

| Item | State |
|---|---|
| `expo-audio` | Installed (`~58.0.12`), plugin set with `microphonePermission: false`, `recordAudioAndroid: false`, `enableBackgroundPlayback: false`. |
| Milestone 0 audio spike | Developer-only (`src/dev/spikes/AudioSpike.tsx`): two players overlapped correctly on a OnePlus phone. **Tap-to-sound latency was never measured on a device**, and interruptions were never tested. |
| Content database | Has `audio` as an asset kind and `audio_name` / `audio_symbol` link roles in its layout, **unused**. This plan leaves them unused (see 2.4). |
| Old speech helper (`speech.ts`) | Removed in C4. Its idea (letter, pause, word) returns as an audio sequence in M4. |
| Per-child settings | `child_settings (child_id, key, value)` exists, nothing writes to it. |
| Parent area behind the grown-up check | Implemented (settings screen and the new Lessons card). |
| Layer rules | `domain` may not import audio; `audio` is a planned layer (`docs/architecture.md`). |
| Start-up rule | Nothing heavy is imported at app start (a test guards it). Audio code must follow it. |

---

## 2. Audio architecture and service boundaries

### 2.1 Layers (Proposed)

```
features/lessons  ──►  audio (AudioManager)  ──►  expo-audio  (one adapter file)
        │                    ▲
        └── reads sound settings (data) and the clip catalogue (generated registry)
domain, data, content: never import audio, and audio never imports them
```

- **`src/audio/` is a new layer.** Screens call it; the lesson engine, repositories and content code do not know it exists. A lint rule keeps it that way, like the existing user/content separation.
- **Only one file imports `expo-audio`**: the *engine adapter*. Everything else talks to a small interface, so tests run on a fake engine and a future change of library touches one file.
- **Audio is loaded lazily**, inside the lesson routes (like the content code), so first-screen time (today 74 ms on the owner's phone) is not affected. A test guards this.

### 2.2 Pieces (Proposed)

| Piece | Responsibility |
|---|---|
| `AudioEngine` (interface) + `expoEngine.ts` (adapter) | Plays one source, stops, reports "finished/failed/interrupted". Two long-lived players (voice, effect); `replace()` instead of creating a player per clip. |
| `AudioManager` | The rules: one voice at a time; a new request interrupts the current voice; sequences ("letter, pause, word"); stop on step change, screen exit, backgrounding; never resumes by itself after an interruption; swallows failures silently. |
| `ClipCatalogue` | Which clips exist and are approved, looked up by clip id (generated registry, section 3.3). |
| `useLessonAudio` (hook in `features/lessons`) | Turns what a screen shows into clip requests (section 5). The **only** place lesson steps and audio meet. |
| `SpeakerButton` (UI component) | The visible, replayable "hear it" control. |
| Sound settings (`data` + parent screen) | Per-child toggles stored in `child_settings` (section 9). |

### 2.3 Voices and channels (Proposed; updated for the owner's three sound controls)

Three kinds of sound, each with its own parent switch (section 9.1):

| Kind | What | Channel |
|---|---|---|
| **Narration** | The narrator: words, titles, instructions | Voice channel |
| **Character voices** | Gajju's cheers and encouragement (Mithu and others later) | Voice channel |
| **Sound effects** | Short non-voice sounds | Effect channel |

- Narrator and Gajju share the **voice channel** and never overlap (two voices at once is unintelligible to a child). They are separate voice
  identities (separate recordings, folders and ids) so each can be switched on or off on its own.
- The **effect channel** is a second player, kept in the architecture with its own parent setting (**D6**). **M4 produces no production sound effects.** The initial
  effects set is **empty**, or limited to **developer-only test tones** (never in a normal build). Production effects, if wanted, are a later-milestone decision with
  their own licensing. There is **no background music and no repeating effect** in M4. Because nothing production exists to switch, the effects row in the parent
  Sound card is hidden until real effects exist (the setting key is defined from the start so no migration or rewrite is needed later).
- The voice list is data (`voices.json`): `narrator` and `gajju` today; Mithu, Chintu, Gauri and others are added later with no code change.

### 2.4 Keeping audio separate from the curriculum (Proposed, as required)

- Audio lives in its own source folder (`audio-src/`) and its own manifest. **The content database and `content-src/` are not changed.** Content never refers to audio; audio refers to content by stable id (one direction only).
- The unused `audio_*` roles in the content database layout stay unused. They are not removed (no layout change).

---

## 3. Audio assets: ids, naming, directories

### 3.1 Asset ids (approved grammar; details in `MILESTONE_4_A1_PLAN.md`)

`<locale>.<speaker>.<category>.<key>`, for example:

| Asset id | What it says |
|---|---|
| `mr-IN.narrator.word.swar.a` | The word for the item, e.g. "अननस" (the item's `name`). |
| `mr-IN.narrator.letter.swar.a` | The letter itself (**D2 deferred**: name, sound or both is for a Marathi educator to decide; **not recorded until then**). |
| `mr-IN.narrator.title.swar-01` | The lesson's spoken title. |
| `mr-IN.narrator.prompt.pick-name` | A fixed instruction (wording written and reviewed by the educator). |
| `mr-IN.gajju.reaction.correct.a` | A Gajju reaction variant. |
| `mr-IN.gajju.reaction.finish.three-stars` | Gajju's line for a three-star finish. |
| `zxx.fx.effect.soft-tap` | A **genuinely language-neutral** effect (reserved; none in M4, D6). |

Ids are stable, never positional, never paths, never reused, and carry **no version**: a replacement is a new **revision** of the same asset id, and the app refers only to the asset id. Marathi wording above is illustration only.

### 3.2 Directory structure (approved; see A1 plan section 4)

```
audio-src/
  voices.json                          voices, rights references, no personal data
  mr-IN/
    manifest.json                      the ledger: assets, revisions, review and approval, history, hashes
    narrator/<category>/<key>.r<N>.m4a approved production files ONLY
    gajju/<category>/<key>.r<N>.m4a
src/audio/generated/mr-IN.ts           GENERATED deterministic registry of approved current revisions (committed)
audio-work/                            git-ignored: working and candidate recordings (never committed)
```

- **Delivery format: AAC-LC in `.m4a`, mono, 48 kHz, about 64 kbps** (approved profile, subject to validation in A0 and the A3 pilot). Opus is not played by iOS.
- **Masters, working, candidate and reviewed recordings are not stored in the repository** (`audio-handover.md`).

### 3.3 Registry and checks (approved design)

- `npm run audio:build` generates the registry from approved current revisions; `audio:check` (CI) runs the 21 rules in the A1 plan (schema, ids, duplicates, missing and unreferenced files, hashes, format, duration and size, unapproved recordings, stale transcripts, content links, rights, letters/D2, masters and tones banned, current revision, required profiles, deterministic registry, registry equals the packaged assets, immutability and history, `zxx` reserved, no personal data).
- A coverage report lists which items and lessons have no approved audio. **Approvals are only ever written by a person; no tool grants them.**

- **Delivery format: AAC-LC in `.m4a`, mono, 48 kHz, about 64 kbps.** It plays on Android and iOS without extra libraries, is small, and Metro already treats `.m4a` as an asset. (Opus is not played by iOS.)
- **Masters (WAV 48 kHz, 24-bit) are not stored in the repository** (about 30 MB, rarely read). **Decision D9:** who archives masters (the studio, or a drive of your choice).

### 3.3 Registry and checks (Proposed, same pattern as the artwork registry)

- Metro needs literal `require()` calls, so `npm run audio:build` **generates** `src/audio/generated/<language>.ts` from the manifest. It lists only clips whose status is `approved`.
- `audio:check` (run in CI like `content:check`) fails when: the registry is out of date; a clip file is missing or not a valid M4A (a small built-in header check reads the duration, no new dependency); the duration differs from the manifest by more than 50 ms; a clip's transcript no longer matches the current content (**stale clip**: the item's name was edited after recording); a clip refers to a content id that does not exist; an id is reused; rights or review fields are missing; or the total audio exceeds the size budget.
- A coverage report (like the existing "unavailable lessons" summary) lists which items and lessons have no approved audio.

---

## 4. Narrator and character voices

**Approved (D1): adult voice artists for both.**

| Voice | Role | Direction |
|---|---|---|
| **Narrator** | Teaches every word, instruction and lesson title | Warm, clear, consistent, native Marathi; a kind teacher. One artist, one room and microphone chain, for every narrator clip. Accent to be agreed with the owner. |
| **Gajju** | Distinct, cheerful, playful, child-friendly encouragement (about 16 short lines) | Character from **performance** (energy, rhythm, a smile in the voice), **not from pitch-shifting**. A light, consistent finish (level, warmth) is allowed; the identity must not depend on processing. |
| Other characters (Mithu, Chintu, Gauri) | **Not in M4** | Added later as new voices with their own clips and briefs |

Rules:
- A teaching word is **always the narrator**, so a child hears one consistent model of pronunciation. Gajju never teaches a word and never speaks an
  instruction a child needs in order to do the task; he only encourages.
- Every spoken sentence also exists as visible text where a child could read it, so nothing is audio-only.
- Per language there is a separate recording set. Voices are not machine-translated and not cloned from another language.
- The full brief for the artists is `docs/audio-recording-brief.md`.

---

## 5. Playback controls and lesson integration

### 5.1 When sound plays (D3 approved with clarification)

Rule: **no unexpected audio when a screen opens, and spoken instructions can always be replayed.**

| Trigger | Example | Default | Controlled by |
|---|---|---|---|
| **The child taps a speaker button** | Replay the instruction or the word on this card | Always works while sound is on | Master + narration (or character voices) |
| **The child taps the thing itself** | Tapping an item in the explore step says its word; tapping an answer says that word | On | Master + narration |
| **A reaction after the child's interaction** | Gajju cheers after a right answer, or gently encourages after a wrong one | On | Master + **character voices** |
| **A sound effect after an interaction** | None in M4 (no production effects) | n/a | Master + **sound effects**, when effects exist |
| **Automatic narration when a step opens** | The narrator reads the instruction as the step appears | **Off by default** | Parent setting "Read each step aloud" (per child) |

Nothing speaks on opening a screen unless a parent has turned automatic narration on. Even then it is suppressed while a screen reader is active
(section 9.2). Character reactions follow the child's own tap and play only when the character-voice setting is on.

### 5.2 Mapping to the existing lesson steps (Proposed; no change to flow, order, progress)

| Step (type) | Visible audio control | Speech |
|---|---|---|
| `welcome` | Speaker next to the lesson title | Lesson title; a short fixed welcome |
| `present` (visual only) | Speaker on the card | The item's word |
| `present` (visual and name) | Speaker on the card | Letter sound, a pause, then the word (the old "letter, pause, word") |
| `explore` | Speaker on the hint; each item is itself tappable | Hint; the tapped item's word |
| `practice` and `review` (picture to name) | Speaker next to the question | "What is this called?" instruction; answer taps say that option's word |
| `practice` and `review` (name to picture) | Speaker next to the question | The target word, then "where is it?" (two clips, played in sequence) |
| `completion` | Speaker on the message | Gajju's line for 1, 2 or 3 stars |

Sentences are built from **a fixed instruction clip plus the item's word clip**, in sequence, so 111 item words serve every question and no per-item sentence is recorded. Marathi word forms must work in a nominative template ("... कुठे आहे?"); the script review checks that no item name needs a case ending (section 9).

### 5.3 Behaviour rules (Proposed)

- The **speaker button** is large (at least 56 dp, like all child targets), always in the same place, and shows a clear "playing" state. **Pressing it again replays the clip from the start** (a clear replay action, requirement 5). If a clip fails to play, the child can press again; the button stays until a clip has failed twice in a session (section 7).
- The button **appears only when the clip is approved** and present. It never shows an "audio pending" or error label (existing rule A20). English, which has no audio, shows no speaker buttons.
- Leaving a step, the screen or the app **stops the voice immediately** and drops anything queued.
- A new tap **interrupts** the current voice (the child is in charge); queued sequences are cancelled with it.
- Audio **never delays** a step, a save or a button: playing is fire-and-forget; a failure changes nothing on screen.
- The **progress, stars, resume and replay rules are untouched**: audio events are not saved and do not count as answers.

---

## 6. Preloading, caching and memory (Proposed)

- At most **two long-lived players** (voice and effect), reused with `replace()`.
- When a step opens, the hook **preloads only what that step can say** (for example the 3 to 6 words of the lesson, and its fixed prompts), using `expo-audio`'s `preload`, and releases them when the lesson is left (`clearPreloadedSource`). Upper bound: **8 preloaded clips**.
- No clip is decoded at app start. The registry is read lazily.
- Clips are tiny (about 10 to 15 KB), so there is no download, no network and no file cache of our own.
- The Android and iOS system own the decoded buffers; the plan is to **verify memory on a device** across a full session (section 11) rather than assume.

---

## 7. Offline behaviour and missing or corrupt audio (Proposed; requirements 3, 4, 5, 10)

- **Everything is bundled and local.** No audio is ever streamed or downloaded from a network, and no third-party audio service is used. Airplane mode changes nothing. This is the same local-first rule as the rest of the app.
- **Missing audio never blocks anything.** A clip that is not recorded or not approved simply has no speaker button; the screen is today's silent screen. The step, the save and the lesson completion do not wait for, depend on, or check audio.
- **Corrupt or failing audio never blocks anything.** A play error is swallowed; the step carries on. The manager remembers a clip as failed for the rest of the session. The child can **press the speaker button again** (a retry); after two failures of the same clip in a session its button is hidden quietly, with no message to the child.
- Because audio events are not saved and do not count as answers, **lesson completion, stars, resume and replay are identical with audio on, off or failing** (a test compares them).
- **Build-time defence (main protection):** `audio:check` rejects a truncated or empty file, a wrong format or duration, and a stale transcript, so a bad clip should never reach a phone.
- A partial set is allowed: lessons keep working with whichever clips are approved (essential for the pilot).
- The developer tools panel counts failed clips so they can be found; children never see an error.

---

## 8. Interruptions and audio mode (D5 approved with clarification)

### 8.1 Approved behaviour

- **Respect the iOS silent switch** (`playsInSilentMode: false`). The Milestone 0 spike used `true`; M4 changes that.
- During a short voice clip **duck** other apps' audio rather than pausing it (`interruptionMode: 'duckOthers'`), and **restore the previous audio behaviour immediately after the clip**: the app must release audio focus (Android) or deactivate the session (iOS) as soon as a clip ends, so a parent's music returns to full volume at once.
- **Stop** playback on: navigation away, the app going to the background or the screen locking, an incoming call or alarm, and headphone or Bluetooth disconnection.
- **Never resume interrupted audio automatically.**

### 8.2 Finding from reading the `expo-audio` source: automatic resume must be actively prevented (MANDATORY)

What the source shows (read, not yet tested on a device):

- **Android:** on a temporary loss of audio focus (a call, an alarm) the library pauses a playing player and sets an internal "paused by the system" flag; when focus returns it **resumes**
  those players itself (`resumeInterruptedPlayables`). A permanent loss (another app starts playing) pauses without a later resume.
- **iOS:** on an interruption the library pauses the player (in `doNotMix`/`mixWithOthers` modes) and, when the system says the interruption ended with "should resume", **resumes** it. In the
  `duckOthers` mode that D5 selects it instead only lowers our volume and later restores it (no restart), but whether the system lets a clip carry on through a call is unverified.
  Headphone removal pauses all players.
- Therefore the library alone **may** violate "never resume automatically" (clearly so on Android).

**The requirement is mandatory and is not weakened.** The manager must treat any pause or stop it did not request as an interruption and **make resume impossible**. The strategy ladder
below is tried in order during A0; the first strategy that passes every no-resume test on the owner's phone is adopted:

| Strategy | Idea |
|---|---|
| S1 | On the first unrequested pause: pause, clear the source, cancel the queue; create a **fresh** player on the child's next tap. |
| S2 | Release (`remove()`) the player on interruption, so the library has nothing registered to resume; recreate on the next tap. |
| S3 | S2 plus deactivating the audio session (`setIsAudioActiveAsync(false)`) on any interruption and background. |
| S4 | Use `mixWithOthers` (the library then holds no audio focus and so has nothing to resume), accepting no ducking. **This contradicts the approved ducking (D5), so it needs your explicit approval.** |
| S5 | If none of S1 to S3 is reliable: **report the limitation and propose an alternative**, for example a small config-plugin patch to the library's resume code, or a different audio library. A new dependency or a patch needs your approval; nothing is adopted silently. |

Playback must never resume on its own, and the manager must prove it in the A0 spike on a real phone (tests T7 to T9 in `docs/MILESTONE_4_A0_PLAN.md`) before A2 builds on it.

### 8.3 Risks to settle in A0

- **Ducking reduces how clearly a child hears the word** if loud music plays behind it; judged on a device with speech-like content in A0 and with real clips in A3.
- **Restoring volume promptly** depends on the library abandoning focus when a clip ends (it has code to release focus when no player is active); A0 measures it with another app playing music.
- The iOS behaviour (silent switch, session deactivation, interruption resume) **cannot be tested** without a Mac or Apple account: recorded as an open gap, as in Milestone 3.

---

## 9. Accessibility and parent settings

### 9.1 Parent settings (D3; D4 still open on where they live)

A **Sound** card in the parent area, behind the existing grown-up check. **Storage (D4 approved): per child, in the existing `child_settings` table; no migration; local only.** Switching the active child applies that child's settings (a child with no stored values gets the defaults below). While a lesson is open its preferences are those of the child who started it, as with progress; changing the active child stops any audio that is playing.

| Setting (key) | Default | What it controls |
|---|---|---|
| **Sound** (`audio.enabled`), the master switch | on | Off: nothing plays and no speaker buttons or sound reactions appear. Overrides the three below. |
| **Narration** (`audio.narration`) | on | The narrator: speaker buttons, taps on items and answers |
| **Character voices** (`audio.characters`) | on | Gajju's reactions (and later characters) |
| **Sound effects** (`audio.effects`) | on | Short effects. The key exists from A2; **the row is hidden while no production effects exist** (D6) |
| **Read each step aloud** (`audio.autoNarrate`) | **off** | Automatic narration when a step opens (needs narration on) |

**There is no in-app volume slider (D8 approved); the device's volume controls are used.** A child cannot reach these switches.

### 9.2 Accessibility

- **Nothing is audio-only.** Instructions and words are also on screen.
- **Screen reader (TalkBack/VoiceOver) active:** automatic reading is suppressed (two voices talking over each other helps no one); speaker buttons stay and are labelled ("Hear the word again", in both languages).
- **Reduce motion** does not affect audio. Hard-of-hearing children lose nothing, because every spoken thing has visible text.
- The speaker button respects the existing 200% text rule (fixed-size icon, label scales).

---

## 10. Pronunciation and native-speaker review workflow (Proposed)

Each recording revision moves through statuses in the manifest ledger: `planned → recorded → in-review → approved` (with the technical, pronunciation, educator and production approvals each recorded separately by a person), or `rejected` / `superseded`. Only the current **approved** revision of an asset is bundled and visible to children.

1. **Scripts** are written from the content (Devanagari and a pronunciation note) by an educator or the owner, using the review sheet **`docs/audio-pronunciation-review.md`**. **Letters are blocked by D2 (deferred): no letter-pronunciation clip is recorded or finalised until a Marathi language educator decides names, sounds or both and the owner approves.** Example words, numbers, colours, object names, lesson titles and fixed prompts do not depend on D2 and can proceed.
2. **Recording** by the narrator and Gajju artists, following `docs/audio-recording-brief.md`. A pilot batch comes first (11.5).
3. **Technical check:** automatic (format, duration, loudness, clipping) plus a listen-through.
4. **Native-speaker pronunciation review (required for every production clip):** per clip, with a pass/fail and a note. Reviewer name and date go into the manifest (never into the app).
5. **Educator review:** is the word a good example for a young child, is the pace and tone right.
6. **Approval** by the owner; the status change is a commit, so it is traceable.

The existing review list (`docs/review-needed.md`) gains the scripts. Reviewers also confirm that no item word needs a case ending when used in the question template.

---

## 11. Licensing and production recording requirements

### 11.1 Rights (must be settled before any clip is committed)

- A written agreement per voice artist: perpetual, worldwide, all media, for this app and its updates; **assignment or an exclusive licence** to the owner; moral-rights waiver where applicable; **a clause forbidding use of the recordings, and the artist's voice, to train or clone voices** (and the app owner agrees not to do so without a new contract); consent to the character use (Gajju).
- Fees including re-records for corrections, and **later recording of new lines in the same voice** (the artist must be available for future updates, or a re-cast replaces the whole voice).
- If any artist is a minor, guardian consent and local child-performer rules apply (one reason to prefer an adult performing Gajju).
- The manifest records, per clip: voice, artist credit, contract reference, recording date. A clip without these **fails `audio:check`**.
- Sound effects and any music: only owner-commissioned or clearly licensed material, with the licence kept alongside.
- **No text-to-speech, voice cloning or generated placeholder is shipped as production audio.** Tools may be used privately to time a script, but nothing synthetic enters `audio-src/`.

### 11.2 Recording specification (Proposed)

The artists' version is `docs/audio-recording-brief.md`.


| Item | Value |
|---|---|
| Room | Treated booth or studio; same room, microphone and chain for every session of a voice |
| Master | WAV, 48 kHz, 24-bit, mono, peaks about -3 dBFS, noise floor below -60 dB |
| Loudness of delivered clips | About -16 LUFS integrated, true peak -1 dBTP, so narrator and Gajju sit at the same level |
| Trim | 80 to 120 ms before, 150 to 250 ms after, no clicks or breaths |
| Delivery | `.m4a` AAC-LC, mono, 48 kHz, about 64 kbps, named by clip id |
| Pace and tone | Slow and clear for a 2 to 8 year old; every instance of one word read the same way |
| Script handling | Each clip as a **separate take** (never cut from running speech), two takes of any difficult letter |

### 11.3 Clip counts (from the current content; Marathi only)

| Clips | Count | Depends on D2? |
|---|---|---|
| Item words (111 items, including the example word of each letter) | 111 | No |
| Lesson titles | 25 | No |
| Fixed instructions, welcome, hints, prompts (narrator) | about 12 | No |
| Gajju cheers, retries, finish lines | about 16 | No |
| **Subtotal without letter clips** | **about 164** | |
| Letter clips: 49 letters, one set (names *or* sounds) | +49 = 213 | **Yes** |
| Letter clips: both names and sounds | +98 = 262 | **Yes** |

The 43 object names are recorded with the other words; the object *lessons* stay hidden until artwork is approved, as today.

### 11.4 Recalculated size (an estimate, not a commitment)

**What this is based on, honestly:** there are **no real speech samples yet.** The only audio in the repository is two synthetic developer tones (a 1.6 s tone and a short
effect), which say nothing about spoken Marathi. So the durations below are **engineer's assumptions**, each including about 0.3 s of head and tail silence, and are to be replaced
by measured values from the pilot (11.5). The previous "213 clips, 2.6 MB" came from 213 x 1.5 s x 8 KB/s and ignored file overhead; it is superseded.

**Method:** size per clip = duration x bitrate / 8 + about 2 KB container overhead (M4A header and AAC priming). Codec: **AAC-LC in `.m4a`, mono, 48 kHz.**

| Assumed average duration (incl. padding) | Clips |
|---|---|
| Item word | 1.2 s (111) |
| Lesson title | 1.6 s (25) |
| Fixed narrator line | 2.5 s (12) |
| Gajju line | 2.2 s (16) |
| Letter clip | 0.9 s (49 per set) |

| Scenario | Clips | Audio time | 48 kbps | **64 kbps (proposed)** | 96 kbps |
|---|---|---|---|---|---|
| No letter clips (D2 undecided) | 164 | 238 s | 1.76 MB | **2.24 MB** | 3.19 MB |
| Letters, one set | 213 | 283 s | 2.12 MB | **2.69 MB** | 3.82 MB |
| Letters, names and sounds | 262 | 327 s | 2.48 MB | **3.14 MB** | 4.44 MB |
| Same, if every clip is **50% longer** than assumed, at 64 kbps | 164 / 213 / 262 | 358 / 424 / 490 s | | **3.19 / 3.82 / 4.44 MB** | |

No production sound effects are included in M4 (D6), so they add nothing; developer-only test tones are not in normal builds. **Reading:** a realistic range is **about 2.2 to 3.2 MB at 64 kbps**, and a pessimistic one is about 4.4 MB. The 4 MB figure
in section 13 is therefore a **cap to design against, not a promise**. The pilot measures the real mean duration, and the cap is then confirmed or changed (A1/A3).
Speech at 48 to 64 kbps AAC-LC mono is generally clear; **a listening test of the pilot at 48, 64 and 96 kbps on a phone speaker and earbuds decides the bitrate.**

### 11.5 Pilot batch (D12; requirement 9)

A small representative batch, **about 30 clips**, before the full recording is commissioned:

| Group | Clips |
|---|---|
| Fixed narrator prompts | about 12 |
| Item words for `numbers-01` (5) and `colors-01` (5) | 10 |
| Lesson titles for those two lessons | 2 |
| Gajju lines (cheers, retries, one finish line) | about 6 |
| **Letters** | **none** (D2 is open) |

It covers every voice, every step type's prompts, numerals and colours (the `swatch` lessons need no artwork), and gives the real durations for the size estimate.
The owner and a native speaker approve the pilot before any more recording is commissioned.

---

## 12. Tests and real-device verification

**Automated (Proposed):**
- Manifest and registry: schema, id rules, no reuse, generation matches the committed registry (drift), file and duration checks with tiny **synthetic test fixtures that live only under `test-support/` and are never bundled**, stale-transcript detection, missing-rights failure, size-budget failure. Mutation-checked like the artwork registry.
- `AudioManager` on a fake engine: one voice at a time; a new request interrupts; sequences in order and cancelled together; stop on step change, unmount and background; no resume after an interruption; a failing clip is silent and not retried; settings off means no play.
- Lesson integration: **zero play calls on mount** (the "no autoplay" guarantee); speaker button shown only for approved clips; correct clip requested for every step type; answers and taps request the right clips; Gajju's reactions switch; reading automatically only when the parent enabled it and a screen reader is not active; progress and saved data **identical** with audio on, off and failing (a test compares them).
- Start-up guard: no audio module in the start-up path; bundle guards for any developer audio panel.
- Accessibility: labels in both languages, tap size, 200% text with the speaker button.
- Settings: the master switch overrides narration, character voices and effects; each of the three works alone; automatic narration defaults off; settings survive restart.
- Interruptions: a pause the manager did not request is treated as an interruption and nothing resumes by itself (fake engine, plus the A0 device result).
- **Missing or corrupt audio never blocks lesson completion**: a test plays a whole lesson with every clip missing, then with every clip failing, and compares the saved progress with the silent run.

**On a real phone (Proposed; none of this exists yet):**
1. Tap-to-sound latency for a preloaded and a cold clip (budgets in section 13), measured by the developer panel.
2. Overlap and rapid taps; interrupt mid-clip; replay.
3. Incoming call, alarm and another app's audio; headphones in and out; Bluetooth; screen lock; app to background and back; rotation.
4. Airplane mode.
5. iOS silent switch (when an iOS build is possible; otherwise recorded as an open gap).
6. TalkBack on with a lesson (no automatic speech; speaker buttons readable).
7. A long session (play through many lessons): memory and responsiveness stay flat.
8. Cold start and first Learn tap times unchanged.
9. **Listening review by a native speaker on the real device speaker and on earbuds**, not only on a studio monitor.

---

## 13. Budgets (caps to design against, confirmed after A0 and the pilot; D10)

| Budget | Value | Status |
|---|---|---|
| Audio size in the installed app (Marathi) | **Cap 4 MB.** Estimate 1.8 to 3.2 MB (section 11.4); pessimistic about 4.4 MB | Cap confirmed after the pilot gives real durations |
| JavaScript added to the production bundle (cumulative M4 growth since A1) | **Hard ceiling 75 KB** (decision A93, 2026-12-04; a ceiling, not a target). Originally proposed at 60 KB; A3 measured +71.7 KB (11.7 KB over that proposal). Above 75 KB: investigate and obtain explicit owner approval first | **Approved (A93)** |
| First screen | Unchanged: under 1 s (74 ms measured on the owner's phone); audio is not loaded at start | Existing budget |
| Tap to sound, preloaded clip | At most 200 ms; cold clip at most 400 ms | **Provisional**: never measured; fixed after A0 |
| Concurrent players | 2 (voice, effect); preloaded clips at most 8 | Proposed |
| Failure cost | A missing or bad clip never delays a screen by more than a frame and never blocks completion | Rule |

---

## 14. Compatibility with the existing lesson engine

- The engine, flow templates, activities, stars, resume and replay rules, `lesson_progress` and all migrations are **unchanged**. Audio is read-only with respect to them.
- The 8-step flow does not gain a step; **no new `audio` activity type** is added (the schema still rejects `listen_pick`, which needs audio and a different design; building it is **not** part of this plan, Decision D7 if you want it later).
- Item words are read from the **same content ids** the lessons already use; a content edit that changes a word is caught by the stale-clip check, not by changing the content structure.
- The content database file does not change, so existing installs are not affected.
- C4's artwork registry and this audio registry are independent; both follow "only owner-approved assets".

---

## 15. Phases A0 to A4 (D11 approved)

**Rule for every phase:** it has its own plan (written and approved before it starts), acceptance criteria, and an approval checkpoint where the owner reviews a report and says go
or no-go. **No phase starts without that approval.** (Milestone 3 was accepted on 2026-12-03.) Each phase reports what is implemented, tested,
device-tested and not verified, separately, as in Milestone 3.

| Phase | Scope | Recordings needed |
|---|---|---|
| A0 | Audio device and playback spike | No |
| A1 | Audio asset tooling and manifest (**ACCEPTED by the owner 2026-12-03**; `MILESTONE_4_A1_REPORT.md`) | No (synthetic test fixtures only) |
| A2 | Audio manager and child audio settings (**ACCEPTED by the owner 2026-12-03**; `MILESTONE_4_A2_REPORT.md` section 8) | No |
| A3 | Lesson integration and pilot recordings (**code implemented 2026-12-03, NOT accepted, not device-tested; recording and the manifest edit not authorised**; `MILESTONE_4_A3_REPORT.md`; plan revision 3; script sheet `audio-pilot-script-sheet.md`) | Pilot (28 clips) |
| A4 | Production recording set and close-out | Full approved set |

### A0. Audio device and playback spike

**Scope:** developer-only panel in the developer-tools build, using only the existing synthetic spike tones (and an owner-supplied private test recording only if
the owner offers one; it is never committed). Measures what `expo-audio` really does on the owner's phone and tests the interruption-handling design (8.2). **No lesson, setting or production change.**
**Out of scope:** lesson integration, settings, any real voice clip, any new dependency.

**The detailed A0 plan, test cases and report formats are in `docs/MILESTONE_4_A0_PLAN.md` (awaiting your approval).** Developer-only: no change to lesson behaviour, curriculum or production audio.

**Acceptance criteria** (each recorded as pass, fail or not testable, with numbers where measured):

1. **Latency:** tap-to-playing for a preloaded clip and a cold clip, 20 taps each; report median and worst; compare with the provisional budgets (200 ms and 400 ms).
2. **Replace and interrupt:** 10 rapid taps and a tap during playback never produce overlapping or doubled sound with the "replace the source and play" approach; replay restarts from the start.
3. **Ducking and restore (Android):** with another app playing music, our clip ducks it (does not pause it) and the music returns to full volume promptly after the clip, measured with a stopwatch (target: within about 0.5 s). Record what the library does with focus.
4. **No automatic resume after interruption (MANDATORY; the key test):** an incoming call or alarm during a clip stops it, and **after the call or alarm ends no sound resumes**. Also another app starting playback. If the library resumes on its own, A0 proves a strategy from the ladder in 8.2 that stops it reliably (repeated, not once); if none does, A0 **reports the limitation and proposes an alternative**. A0 does not pass this item by weakening it.
5. **Headphone or Bluetooth disconnect** mid-clip: playback stops and does **not** continue on the speaker.
6. **Background, screen lock and navigation away:** playback stops, nothing plays on return.
7. **Airplane mode:** unaffected.
8. **Repetition and memory:** 200 plays of 6 clips: no crash, no audible degradation, latency in the last 50 plays within 20% of the first 50; native memory observed if the owner can run a memory dump (otherwise stated as not measured).
9. **Normal builds unaffected:** the spike is excluded from the normal bundle (guard checked both ways), first screen and Learn-tap times unchanged.
10. **iOS items** (silent switch, session release, interruption resume) listed as **not testable** (no Mac or Apple account known) and carried as an open gap.
11. **Report:** a short A0 report with results, the audio configuration chosen for A2, any change to the budgets, and a **go or no-go** for A1.

**Approval checkpoint:** the owner reviews the A0 report and approves A1 (or asks for changes).

### A1. Audio asset tooling and manifest

**Scope:** `audio-src/` layout, `voices.json`, manifest schema, id rules, `audio:build` and `audio:check`, the generated registry, M4A header and duration reader, rights and review-status
fields, stale-transcript check, size-budget check, coverage report, script templates. No playback in lessons.
**Acceptance criteria:** a clip with a missing file, wrong format, wrong duration, stale transcript, missing rights, missing review status, reused id or unknown content id fails the check, each with a test (mutation-checked); the registry contains only `approved` clips; the generated registry matches the committed one (drift check in CI); the coverage report lists missing audio; the size budget fails when exceeded; the content database and `content-src/` are unchanged; no new dependency; normal bundle size change within budget; all tests, lint, typecheck, format green.
**Approval checkpoint:** the owner reviews the manifest design and the checks, and approves A2.

### A2. Audio manager and parent settings

**Scope:** `AudioManager`, the engine adapter (the only `expo-audio` import), the fake engine, `SpeakerButton`, the Sound card with the five settings (9.1), settings storage (D4), the lint rule.
**Acceptance criteria:** one voice at a time; a new request interrupts; sequences ordered and cancelled together; stop on step change, unmount, background; **no automatic resume after an interruption**; a failing clip is silent and does not block anything; the master switch overrides the others; narration, character voices and effects are switchable independently; automatic narration defaults to off; settings persist per child in `child_settings` (no migration) and survive restart; **switching the active child applies that child's own preferences** (tested with two children with different settings), and a child with no stored values gets the defaults; no in-app volume slider exists; parent area only; the start-up path stays free of audio (test); developer-panel check on the phone; all automated checks green.
**Approval checkpoint:** the owner reviews the manager, the settings screen and the device results, and approves A3.

### A3. Lesson integration and pilot recordings

**Scope:** `useLessonAudio` and speaker buttons across the steps; the approved pilot batch (about 30 clips, no letters) delivered, reviewed and approved; real-device verification with real voices.
**Acceptance criteria:** **zero play calls when a screen opens** unless the parent turned automatic narration on; speaker buttons only for approved clips; every step type requests the right clips; answers and taps request the right word; Gajju's reactions follow the child's interaction and the setting; progress, stars, resume and replay **identical** with audio on, off and failing (test); a missing or corrupt clip never blocks completion; pilot clips each have a native-speaker approval, rights record and measured duration; real size and latency compared with the budgets and the cap confirmed or changed; a listening test of the bitrate options; the owner's device checks (interruptions, airplane mode, TalkBack, 200% text with the speaker button).
**Approval checkpoint:** the owner (and a native speaker) approves the pilot; the owner approves commissioning the full set.

### A4. Production recording set and close-out

**Scope:** the full recordings (letters only after D2 is decided and approved), review sign-offs, integration of all approved clips, final device verification, M4 close-out report.
**Acceptance criteria:** every bundled clip approved by a native Marathi speaker, with rights and review records; coverage matches the agreed scope; size within the confirmed cap; budgets met on the owner's phone; device checks pass and are recorded; no change to lesson content or progress rules; M4 close-out report with implemented, tested, device-tested, not-verified and open gaps.
**Approval checkpoint:** the owner accepts Milestone 4.

---

## 16. Files expected to change or be created (Proposed)

**New:** `audio-src/` (voices, manifest, scripts, clips); `src/audio/` (manager, engine interface and Expo adapter, catalogue, `useLessonAudio` lives in `src/features/lessons/`), `src/audio/generated/mr-IN.ts`; `src/ui/components/SpeakerButton.tsx`; `src/features/parent/SoundCard.tsx` (or beside the settings screen); `scripts/audio/` (build, check, mp4 duration reader); `docs/audio.md`, `docs/audio-authoring.md`, `docs/MILESTONE_4_*_REPORT.md` (already written: `docs/audio-recording-brief.md`, `docs/audio-pronunciation-review.md`, `docs/audio-handover.md`, `docs/MILESTONE_4_A0_PLAN.md`); tests under `__tests__/audio/` and a fake engine in `test-support/`.

**Changed:** `src/features/lessons/{WelcomeStep,PresentStep,ExploreStep,PracticeStep,CompletionStep,LessonPlayerScreen}.tsx` (speaker buttons, no logic change); `src/app/(parent)/settings.tsx` (Sound card, lazy like the Lessons card); `src/i18n/packs/{mr-IN,en-IN}.ts` (labels only); `src/data/store.ts` or a small settings module (read and write the three keys); `eslint.config.js` (audio layer rules); `package.json` (scripts: `audio:build`, `audio:check`); `.github/workflows/ci.yml` (audio check); `scripts/assert-no-dev-tools.mjs` (any developer audio panel marker); `docs/architecture.md`, `docs/HANDOFF.md`, `docs/decisions.md`.

**Not changed:** the lesson engine and activities, flow templates, `content-src/`, the content database and its schema, `user.db` migrations, `lesson_progress`, the artwork registry, the existing lesson step logic.

---

## 17. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Voice casting, contracts and recording take longer than the code | M4 cannot ship; code waits | Start casting now; pilot batch early; code behind approved-clip gating so partial audio is safe |
| Letter pronunciation decisions (sound vs name, schwa) | Re-recording a whole set | Decide D2 with an educator **before** any letter is recorded; pilot with a few letters first |
| Template sentences sound wrong for some Marathi words | Awkward or ungrammatical prompts | Native review of every prompt with every item category; keep prompts case-neutral |
| Latency or interruption behaviour worse than expected on other phones | A "dead" tap feels broken | A0 spike now; preload; budgets; low-end phone borrowed if possible (none available today) |
| iOS cannot be tested (no Mac or Apple account known) | Silent-switch, interruption and session behaviour unverified on iOS | Recorded as an open gap as in M3; rely on library behaviour read from source |
| Audio gets loaded into the start-up path | First screen slows | Lazy loading and the existing start-up test, extended |
| An edited word makes a clip say the wrong thing | A child hears a different word than they read | Stale-transcript check fails CI |
| Rights gaps | Legal exposure, removal at store review | Rights fields mandatory; no clip without a contract reference |
| The language educator for D2 is not found or is late | Letter lessons stay silent; the full recording set is delayed | Everything except letters can proceed; letters are the last group recorded |
| The library resumes audio after a call | A clip restarts out of context | A0 test 4 and the stop-and-unload design (8.2) |
| Children's content policies (Play Families, Apple Kids) | Review rejection | No microphone, no network, no ads, no data; sound controls in the parent area |

---

## 18. Decisions: final status

The table in section 0.1 is authoritative. After the owner's latest review:

| # | Status |
|---|---|
| D1 | Approved |
| D2 | **Deferred**: until a qualified Marathi language educator is identified and approves the pronunciation convention; nothing about letters is finalised or recorded before that |
| D3 | Approved with clarification |
| D4 | Approved: per child in `child_settings`, no migration, profile switching applies the right child's settings |
| D5 | Approved with clarification |
| D6 | Approved with deferred production: channel and setting in the architecture; no production effects in M4 |
| D7 | Deferred to M6 |
| D8 | Approved: no in-app volume slider |
| D9 | Approved: masters outside the repository; studio originals plus a private backup under the owner's control; process in `docs/audio-handover.md` |
| D10 | Caps confirmed after A0 and the pilot |
| D11 | Approved |
| D12 | Approved in principle; list confirmed at A3 |

**Still open:** D2 (the educator). **Milestone 3 was accepted on 2026-12-03; the A0 plan (`docs/MILESTONE_4_A0_PLAN.md`) is approved and A0 is authorised.** A1 and later phases need separate approval.
