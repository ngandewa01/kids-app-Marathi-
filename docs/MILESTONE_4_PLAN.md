# Milestone 4 plan: audio and narration (for owner review)

Status: **proposal. Nothing in M4 has been implemented, and no application code has been changed to write this plan.**
Every item below is one of: **Implemented** (exists today), **Proposed** (my suggestion), or **Decision** (needs your approval).
Wording in the product direction comes from the owner's M4 brief.

## 0. Summary

| Question | Answer |
|---|---|
| Goal | A Marathi-first spoken layer on the existing lessons: a warm narrator teaches and instructs, Gajju cheers. Offline, never surprising, always replayable. |
| What changes in the lesson engine, curriculum, progress rules? | **Nothing.** Audio is a layer that listens to what the screens show; the engine, content database and `user.db` lesson tables are untouched. |
| New dependency? | **None.** `expo-audio` is already installed and configured (no microphone, no background playback). |
| New database migration? | **None.** Sound settings reuse the existing per-child `child_settings` table. |
| Biggest dependency | **Recorded Marathi voices.** The code can be finished and tested without them; the feature cannot ship without them. About **220 clips**, two voices. |
| Voice | **Recorded by human voice artists.** No text-to-speech as the shipped voice, and no synthetic placeholder is ever bundled as production audio. |
| Estimated added size | About **2.5 to 3 MB** of audio for Marathi (proposed budget: 4 MB), plus under 60 KB of JavaScript. |
| Suggested approach | Four checkpoints (A0 to A3), each needing your approval, like Milestone 3. |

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

### 2.3 Voices and channels (Proposed)

- **Voice channel:** narrator and Gajju share it. They never overlap, because two voices at once is unintelligible to a child. Narrator and Gajju are separate *voice identities* (different recordings, different folders, different ids) on one channel.
- **Effect channel:** a second player for short sounds. **Decision D6** whether M4 includes sound effects at all (see section 14).
- The voice list is data (`voices.json`): `narrator`, `gajju` today; further voices (for example Chintu and Gauri) are added later as new entries and new clips, with no code change.

### 2.4 Keeping audio separate from the curriculum (Proposed, as required)

- Audio lives in its own source folder (`audio-src/`) and its own manifest. **The content database and `content-src/` are not changed.** Content never refers to audio; audio refers to content by stable id (one direction only).
- The unused `audio_*` roles in the content database layout stay unused. They are not removed (no layout change).

---

## 3. Audio assets: ids, naming, directories

### 3.1 Clip ids

`<language>/<voice>/<kind>/<key>`, for example:

| Id | What it says |
|---|---|
| `mr-IN/narrator/item-word/swar.a` | The word for the item, e.g. "अननस" (the item's `name`). |
| `mr-IN/narrator/item-letter/swar.a` | The sound of the letter itself, "अ" (**Decision D2**: letter sound or letter name). |
| `mr-IN/narrator/lesson-title/swar-01` | The lesson's title, "स्वर एक". |
| `mr-IN/narrator/prompt/pick-name` | A fixed instruction, e.g. "याचं नाव काय आहे?". |
| `mr-IN/narrator/prompt/pick-picture` | The suffix instruction, e.g. "कुठे आहे?" (spoken after an item word). |
| `mr-IN/gajju/cheer/03` | A Gajju reaction, e.g. "शाबास!". |
| `mr-IN/gajju/retry/02` | A gentle "try again". |
| `mr-IN/gajju/finish/three-stars` | Completion lines by number of stars. |

Ids derive from the **existing stable content ids** and are never reused. Marathi wording of the prompts above is an illustration only; the real scripts are written and reviewed by a native speaker (section 9).

### 3.2 Directory structure (Proposed)

```
audio-src/
  voices.json                      voice identities (id, role, talent credit, language)
  mr-IN/
    manifest.json                  every clip: id, file, transcript, status, review, rights
    narrator/  *.m4a               one file per clip, named by id, dots kept (item-word.swar.a.m4a)
    gajju/     *.m4a
    scripts/   *.md                recording scripts and pronunciation notes (not bundled)
src/audio/generated/mr-IN.ts      GENERATED registry: literal require() per APPROVED clip (committed)
```

- **Delivery format: AAC-LC in `.m4a`, mono, 48 kHz, about 64 kbps.** It plays on Android and iOS without extra libraries, is small, and Metro already treats `.m4a` as an asset. (Opus is not played by iOS.)
- **Masters (WAV 48 kHz, 24-bit) are not stored in the repository** (about 30 MB, rarely read). **Decision D9:** who archives masters (the studio, or a drive of your choice).

### 3.3 Registry and checks (Proposed, same pattern as the artwork registry)

- Metro needs literal `require()` calls, so `npm run audio:build` **generates** `src/audio/generated/<language>.ts` from the manifest. It lists only clips whose status is `approved`.
- `audio:check` (run in CI like `content:check`) fails when: the registry is out of date; a clip file is missing or not a valid M4A (a small built-in header check reads the duration, no new dependency); the duration differs from the manifest by more than 50 ms; a clip's transcript no longer matches the current content (**stale clip**: the item's name was edited after recording); a clip refers to a content id that does not exist; an id is reused; rights or review fields are missing; or the total audio exceeds the size budget.
- A coverage report (like the existing "unavailable lessons" summary) lists which items and lessons have no approved audio.

---

## 4. Narrator and character voices

| Voice | Role (Proposed) | Casting |
|---|---|---|
| **Narrator** | Warm, calm, native Marathi, one consistent voice for every teaching word, instruction and lesson title. | **Decision D1**: voice artist, gender/age impression, regional accent (for example standard Pune/Mumbai Marathi). |
| **Gajju** | Distinct, cheerful, playful: "शाबास!", "चल पुन्हा!", completion lines. Few, short, varied lines (about 16). | **Decision D1**: an adult performing a friendly child-like elephant voice is recommended (simpler consent and contracts than a child actor). |
| Other characters (Mithu, Chintu, Gauri) | **Not in M4.** Added later as new voices in `voices.json` with their own clips. | Future. |

Strategy rules:
- A teaching word is **always the narrator**, never Gajju, so a child hears one consistent model of pronunciation.
- Gajju never teaches a word and never speaks an instruction a child needs to understand the task; he only encourages.
- Every spoken sentence also exists as visible text where a child could read it, so nothing is audio-only (accessibility, section 9).
- Per language, there is a separate recording set. Voices are not translated by machine and not cloned from another language.

---

## 5. Playback controls and lesson integration

### 5.1 When sound plays (Proposed; **Decision D3** on the defaults)

Your rule: **no audio autoplays unexpectedly, and spoken instructions can be replayed.** I propose three kinds of triggers:

| Trigger | Example | Default |
|---|---|---|
| **The child taps a speaker button** | Replay the instruction or the word on this card | Always works |
| **The child taps the thing itself** | Tapping an item in the explore step says its word; tapping an answer says that word | On: it is a direct result of the child's own tap |
| **A reaction to the child's answer** | Gajju says a cheer after a right answer or a gentle retry | On, with its own parent switch ("Gajju's reactions") |
| **Automatic reading of a step when it opens** | The narrator reads the instruction as soon as the step appears | **Off by default**, parent switch "Read each step aloud automatically" per child |

**D3 recommendation:** nothing speaks when a screen opens until a parent turns that switch on. For 2 to 4 year olds who cannot read, a parent will likely turn it on; I recommend you decide whether that default should instead be on for the youngest age band. Hearing the child's own action answered is treated as expected, not "autoplay".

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

- The **speaker button** is large (at least 56 dp, like all child targets), always in the same place, and shows a clear "playing" state. Replay stops the current clip and restarts it.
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

## 7. Offline behaviour and missing or corrupt audio (Proposed)

- **Everything is bundled.** There is no network access for audio. Airplane mode changes nothing.
- **Missing clip** (not recorded yet or not approved): the speaker button is not shown for it; the screen is exactly today's silent screen. This is the same "unavailable until approved" idea as object illustrations.
- **Bad clip at runtime** (cannot decode, player error): the manager stops quietly, remembers the clip as bad for the rest of the session so it does not retry on every tap, and the speaker button for that clip disappears. The child sees nothing. A counter is kept for the developer tools panel.
- **Bad clip at build time** is the main defence: `audio:check` rejects a truncated or empty file, a wrong duration, a wrong format, or a stale transcript.
- A partial set is allowed: lessons keep working with whichever clips are approved (important for the pilot, section 12).

---

## 8. Interruptions (Proposed; checked against what `expo-audio` does)

What the library already does, read from its source: on Android it requests audio focus, **pauses** when focus is lost (a call, an alarm, another app), and has a "duck" mode; on iOS it observes the audio-session interruption notification.

Our rules on top of it:
- **A phone call, alarm or other app takes the sound:** the clip stops and is **not resumed** afterwards (resuming speech seconds later, out of context, would be an unexpected sound).
- **App goes to the background or the screen locks:** stop everything and cancel queued sequences. Background playback stays disabled in the app config (already set).
- **Navigating away or the step changing:** stop at once.
- **Headphones unplugged or Bluetooth disconnected:** stop (the system pauses; we do not resume), so audio never jumps to the phone speaker unexpectedly.
- **Audio mode (Decision D5):** I recommend `interruptionMode: 'doNotMix'` for the voice (other apps' audio pauses only while a short clip plays, so the child can hear the word), and `playsInSilentMode: false` on iOS (a phone on silent stays silent, in line with "no unexpected audio"). The M0 spike used `playsInSilentMode: true`; I recommend changing that. Say if you prefer narration to play even on silent.

---

## 9. Accessibility and parent settings

### 9.1 Parent settings (Proposed; inside the existing grown-up check)

Per child, stored in `child_settings` (no migration), edited on a new **Sound** card in the parent area:

| Setting (key) | Default | Meaning |
|---|---|---|
| `audio.enabled` | on | Master switch. Off: no speaker buttons, nothing plays. |
| `audio.autoRead` | **off** (D3) | Read each step aloud automatically when it opens. |
| `audio.gajju` | on | Gajju's reactions after answers and at the end of a lesson. |

Volume is the phone's own volume; the app does not add a second slider (**Decision D8**, recommended). A child cannot reach these switches.

### 9.2 Accessibility

- **Nothing is audio-only.** Instructions and words are also on screen.
- **Screen reader (TalkBack/VoiceOver) active:** automatic reading is suppressed (two voices talking over each other helps no one); speaker buttons stay and are labelled ("Hear the word again", in both languages).
- **Reduce motion** does not affect audio. Hard-of-hearing children lose nothing, because every spoken thing has visible text.
- The speaker button respects the existing 200% text rule (fixed-size icon, label scales).

---

## 10. Pronunciation and native-speaker review workflow (Proposed)

Each clip moves through **recorded status** values in the manifest: `scripted → recorded → technical-ok → pronunciation-reviewed → educator-reviewed → approved`. Only `approved` clips are bundled and visible to children.

1. **Scripts** are written from the content (Devanagari, a pronunciation note, and for letters the intended sound), by an educator or the owner. Letters are the hardest: the lessons teach ~49 letters and each needs a decision (**D2**: say the *sound* "क" as in ka, or the letter *name*; schwa handling for consonants; ळ, ॲ, ऑ, अं, अः, क्ष, ज्ञ).
2. **Recording** by the narrator and Gajju artists (section 11). A pilot batch comes first.
3. **Technical check:** automatic (format, duration, loudness, clipping) plus a listen-through.
4. **Native-speaker pronunciation review:** per clip, with a pass/fail and a note. Reviewer name and date go into the manifest (never into the app).
5. **Educator review:** is the word a good example for a young child, is the pace and tone right.
6. **Approval** by the owner; the status change is a commit, so it is traceable.

The existing review list (`docs/review-needed.md`) gains the scripts. Reviewers also confirm that no item word needs a case ending when used in the question template.

---

## 11. Licensing and production recording requirements

**Rights (must be settled before any clip is committed):**
- A written agreement per voice artist: perpetual, worldwide, all media, for this app and its updates; **assignment or an exclusive licence** to the owner; moral-rights waiver where applicable; **a clause forbidding use of the recordings, and the artist's voice, to train or clone voices** (and the app owner agrees not to do so without a new contract); consent to the character use (Gajju).
- Fees including re-records for corrections, and **later recording of new lines in the same voice** (the artist must be available for future updates, or a re-cast replaces the whole voice).
- If any artist is a minor, guardian consent and local child-performer rules apply (one reason to prefer an adult performing Gajju).
- The manifest records, per clip: voice, artist credit, contract reference, recording date. A clip without these **fails `audio:check`**.
- Sound effects and any music: only owner-commissioned or clearly licensed material, with the licence kept alongside.
- **No text-to-speech, voice cloning or generated placeholder is shipped as production audio.** Tools may be used privately to time a script, but nothing synthetic enters `audio-src/`.

**Recording specification (Proposed):**

| Item | Value |
|---|---|
| Room | Treated booth or studio; same room, microphone and chain for every session of a voice |
| Master | WAV, 48 kHz, 24-bit, mono, peaks about -3 dBFS, noise floor below -60 dB |
| Loudness of delivered clips | About -16 LUFS integrated, true peak -1 dBTP, so narrator and Gajju sit at the same level |
| Trim | 80 to 120 ms before, 150 to 250 ms after, no clicks or breaths |
| Delivery | `.m4a` AAC-LC, mono, 48 kHz, about 64 kbps, named by clip id |
| Pace and tone | Slow and clear for a 2 to 8 year old; every instance of one word read the same way |
| Script handling | Each clip as a **separate take** (never cut from running speech), two takes of any difficult letter |

**Estimated clip counts (from the current content; Marathi only):**

| Clips | Count |
|---|---|
| Item words (111 items) | 111 |
| Letter sounds (15 vowels + 34 consonants) | 49 |
| Lesson titles | 25 |
| Fixed instructions, welcome, hints, prompts (narrator) | about 12 |
| Gajju cheers, retries, completion lines | about 16 |
| **Total** | **about 213** |

At about 1.5 s per clip and 64 kbps that is **about 2.6 MB**. The 43 object names are recorded with the other words; the object *lessons* stay hidden until artwork is approved, as today.

---

## 12. Tests and real-device verification

**Automated (Proposed):**
- Manifest and registry: schema, id rules, no reuse, generation matches the committed registry (drift), file and duration checks with tiny **synthetic test fixtures that live only under `test-support/` and are never bundled**, stale-transcript detection, missing-rights failure, size-budget failure. Mutation-checked like the artwork registry.
- `AudioManager` on a fake engine: one voice at a time; a new request interrupts; sequences in order and cancelled together; stop on step change, unmount and background; no resume after an interruption; a failing clip is silent and not retried; settings off means no play.
- Lesson integration: **zero play calls on mount** (the "no autoplay" guarantee); speaker button shown only for approved clips; correct clip requested for every step type; answers and taps request the right clips; Gajju's reactions switch; reading automatically only when the parent enabled it and a screen reader is not active; progress and saved data **identical** with audio on, off and failing (a test compares them).
- Start-up guard: no audio module in the start-up path; bundle guards for any developer audio panel.
- Accessibility: labels in both languages, tap size, 200% text with the speaker button.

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

## 13. Budgets (Proposed; confirm or change)

| Budget | Value |
|---|---|
| Audio size in the installed app (Marathi) | **At most 4 MB** (estimate 2.6 MB) |
| JavaScript added to the production bundle | **At most 60 KB** |
| First screen | Unchanged: under 1 s (today 74 ms); audio is not loaded at start |
| Tap to sound, preloaded clip | **At most 200 ms**; cold clip at most 400 ms (first measurement on the pilot, then fix the numbers) |
| Concurrent players | 2; preloaded clips at most 8 |
| Failures | A missing or bad clip never delays a screen by more than a frame |

---

## 14. Compatibility with the existing lesson engine

- The engine, flow templates, activities, stars, resume and replay rules, `lesson_progress` and all migrations are **unchanged**. Audio is read-only with respect to them.
- The 8-step flow does not gain a step; **no new `audio` activity type** is added (the schema still rejects `listen_pick`, which needs audio and a different design; building it is **not** part of this plan, Decision D7 if you want it later).
- Item words are read from the **same content ids** the lessons already use; a content edit that changes a word is caught by the stale-clip check, not by changing the content structure.
- The content database file does not change, so existing installs are not affected.
- C4's artwork registry and this audio registry are independent; both follow "only owner-approved assets".

---

## 15. Checkpoints (Proposed; each needs your approval, as in Milestone 3)

| Checkpoint | Scope | Needs recordings? |
|---|---|---|
| **A0, verification spike** | Developer-only: measure expo-audio latency, interruptions (call, headphones, background), overlap and memory on your phone, using the existing spike tones. Decide the audio mode. No lesson changes. | No |
| **A1, audio data and tooling** | `audio-src/` layout, manifest schema, `audio:build` and `audio:check`, rights fields, review statuses, size budget, coverage report, script templates. No playback in lessons. | No (synthetic test fixtures only) |
| **A2, manager and settings** | `AudioManager`, engine adapter, `SpeakerButton`, the Sound card in the parent area, settings in `child_settings`. Tested on the fake engine and the developer panel. | No |
| **A3, lesson integration and pilot** | `useLessonAudio` and speaker buttons across the steps. Pilot batch of real clips (suggested: the fixed phrases, lesson `swar-01` and `numbers-01`) to prove the full path on a phone. | **Yes: the pilot batch** |
| **A4, production batch and close-out** | All approved clips, review sign-offs, device verification, bundle and size budgets, M4 close-out report. | **Yes: the full set** |

The recording and review work is **the critical path**: code for A0 to A2 can run while scripts are written and artists are cast.

---

## 16. Files expected to change or be created (Proposed)

**New:** `audio-src/` (voices, manifest, scripts, clips); `src/audio/` (manager, engine interface and Expo adapter, catalogue, `useLessonAudio` lives in `src/features/lessons/`), `src/audio/generated/mr-IN.ts`; `src/ui/components/SpeakerButton.tsx`; `src/features/parent/SoundCard.tsx` (or beside the settings screen); `scripts/audio/` (build, check, mp4 duration reader); `docs/audio.md`, `docs/audio-authoring.md`, `docs/MILESTONE_4_*_REPORT.md`; tests under `__tests__/audio/` and a fake engine in `test-support/`.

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
| Children's content policies (Play Families, Apple Kids) | Review rejection | No microphone, no network, no ads, no data; sound controls in the parent area |

---

## 18. Decisions needed from you

| # | Decision | My recommendation |
|---|---|---|
| D1 | Voice artists and casting: narrator (warm, native Marathi, accent) and Gajju (cheerful) | Adult artists for both; Gajju an adult performing a playful, child-friendly voice |
| D2 | Letters: teach the **sound** or the **name**; how consonants end (schwa) | Decide with an educator before recording; pilot 5 letters first |
| D3 | Autoplay policy | Nothing plays when a screen opens by default; child taps and reactions to the child's own answers are fine; parent switch for automatic reading, per child |
| D4 | Where sound settings live | Per child, in `child_settings` (no migration) |
| D5 | Audio mode | `doNotMix` for the voice; iOS silent switch respected (`playsInSilentMode: false`) |
| D6 | Sound effects in M4 | Leave out of M4 (narration only); add as a small later item if wanted |
| D7 | A "listen and pick" activity | Not in M4; separate design later |
| D8 | In-app volume slider | None: use the phone's volume |
| D9 | Where the master recordings are kept | Studio or owner's drive, never the repository |
| D10 | Budgets in section 13 | Accept as proposed, then fix numbers after the pilot |
| D11 | Checkpoint plan A0 to A4 | Approve the sequence; each checkpoint separately |
| D12 | Pilot batch scope for A3 | Fixed phrases, `swar-01`, `numbers-01`: about 40 clips |

**I will not implement anything in M4 until you approve this plan, and then only the checkpoint you approve.**
