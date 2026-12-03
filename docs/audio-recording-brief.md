# Recording brief for the voice artists (draft for owner approval)

Status: **draft.** Not sent to anyone. Written for Milestone 4 (`MILESTONE_4_PLAN.md`). Contracts and fees are the owner's to settle
(this brief is not legal advice). Marathi scripts come from the educator-approved pronunciation sheet
(`audio-pronunciation-review.md`); **no letter clip is recorded until decision D2 is made.**

## 1. The project

A children's learning app for ages 2 to 8, Marathi first. A child sees a letter, number, colour or picture, and hears it spoken
clearly; a friendly elephant, **Gajju**, cheers them on. It works offline: every clip is bundled in the app. Short clips only
(a word, a short instruction, a cheer). The recordings are the voice of the app for years, so consistency matters more than variety.

## 2. The two voices (decided: adult artists for both)

| Voice | Who | Direction |
|---|---|---|
| **Narrator** | An adult native Marathi speaker | Warm, calm, clear, unhurried. A kind teacher, not a newsreader and not a cartoon. Every word is a model of correct pronunciation, so it must sound natural and standard (accent to be agreed with the owner, for example standard Pune or Mumbai Marathi). The same person, in the same room and microphone chain, for every narrator clip. |
| **Gajju** | An adult native Marathi speaker performing a character | A friendly baby elephant: cheerful, playful, a little silly, always kind. The character comes from **performance** (energy, smile in the voice, rhythm), **not from pitch-shifting or heavy processing**. A light, consistent finish (level and a touch of warmth) is allowed; the artist must be able to deliver the character live. |

Gajju is never sad or disappointed when a child makes a mistake. Gajju does not teach words or give the instructions a child needs
to do a task. Other characters (Mithu, Chintu, Gauri) will be added later with their own artists and briefs.

## 3. What is recorded (counts are estimates)

| Group | Voice | About | Notes |
|---|---|---|---|
| Item words (numbers, colours, objects, and the example word of every letter) | Narrator | 111 | One word per clip |
| Lesson titles | Narrator | 25 | Spoken form from the pronunciation sheet |
| Fixed instructions and prompts | Narrator | about 12 | Short sentences |
| Gajju cheers, gentle retries, finish lines | Gajju | about 16 | Several variants of each, so repeats feel fresh |
| **Letter clips** | Narrator | **not yet** | **Held until the educator decides letter names, sounds or both (D2)** |

## 4. Pilot batch first (about 30 clips)

Before the full set, record a small pilot: the fixed prompts, the words and titles of the numbers and colours lessons, two lesson
titles and about 6 Gajju lines. It proves the whole path (recording, review, the app on a real phone) and lets the owner confirm the
voices before the rest is commissioned. The pilot contains **no letter clips**. The full set is commissioned only after the owner
approves the pilot and a native-speaker review of it.

## 5. Technical specification

| Item | Requirement |
|---|---|
| Room | Treated booth or studio; the same room, microphone, preamp and distance for every session of a voice |
| Master format | WAV, 48 kHz, 24-bit, mono, one file per clip |
| Levels | Peaks about -3 dBFS; no clipping; noise floor below -60 dB; no hum, room echo, mouth clicks or breath noise |
| Delivery loudness | About -16 LUFS integrated per clip, true peak -1 dBTP, so both voices sit at the same level |
| Edges | 80 to 120 ms of silence before, 150 to 250 ms after; no clicks |
| Takes | Every clip is its own take (never cut out of running speech); a difficult word gets two takes; the artist labels the chosen take |
| Pace | Slow and clear; every repeat of the same word read the same way |
| Files | Named exactly by the **asset id** in the script sheet (for example `mr-IN.narrator.word.numbers.1.wav`), plus the take number. A re-recording of an existing clip is a new **revision** of the same asset id |
| Final app format | The studio or the engineer converts to `.m4a` (AAC-LC, mono, 48 kHz, about 64 kbps). Masters are kept by the studio or the owner, not in the repository |

## 6. Script format the artist receives

One row per clip: **asset id** (grammar `<locale>.<speaker>.<category>.<key>`, see `MILESTONE_4_A1_PLAN.md`), the line in Devanagari, a pronunciation note (for example how to say a conjunct), the intent for Gajju lines
(for example "delighted, short"), and a reference to the approved review decision. The artist records exactly the approved text and raises
any doubt in writing instead of changing words.

## 7. Approval workflow (every production clip)

1. **Recorded** by the artist, clip by clip.
2. **Technical check**: format, duration, loudness, clipping, noise (automatic plus a listen-through).
3. **Native-speaker pronunciation review**: pass or fail per clip, with a note. **All production Marathi recordings must be approved
   by a native Marathi speaker.** Rejected clips are re-recorded.
4. **Educator review**: tone and pace right for a 2 to 8 year old.
5. **Owner approval**. Only approved clips are included in the app.

A reviewer listens on a phone speaker and on earbuds as well as on studio monitors.

## 8. Rights (the owner settles these in writing before any clip is used)

- A written agreement per artist: perpetual, worldwide, all media, for this app and its updates; assignment or an exclusive licence to the owner; moral-rights waiver where applicable.
- **No use of the recordings, or of the artist's voice, to train, clone or synthesise voices**, by anyone, without a new agreement.
- The artist's consent to the Gajju character use, and availability (or a stated fee) for **later recordings in the same voice**.
- Fees including re-records for corrections.
- Each delivered clip is logged with: voice, artist credit, contract reference and recording date. A clip without these is not used.
- No text-to-speech, cloned voice or synthetic placeholder is used as production audio.

## 9. Delivery checklist

- [ ] Masters named by asset id and take, one per clip.
- [ ] A list of the chosen takes and any retakes requested.
- [ ] Contract reference and credit text.
- [ ] Notes on anything the artist wants reviewed.
