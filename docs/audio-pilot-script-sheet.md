# Pilot script sheet (wording only; NOTHING HERE IS APPROVED)

Revision 1 (status updated 2026-12-03). Written by the engineer for the owner's review. **This is a draft of wording, delivery guidance and asset ids for the A3 pilot (28 clips, no letters).** It is **not** a recording script yet and **recording is not authorised.**
It supports `MILESTONE_4_A3_PLAN.md` (section 3). It extends the sheet an educator already reviews (`audio-pronunciation-review.md`, Parts B, C, D) and the artists' brief (`audio-recording-brief.md`).

## 0. Read this first

**Reviewers (owner's decision, 2026-12-03):** a **qualified Marathi language educator** reviews educational correctness and pronunciation; a **native Marathi speaker** reviews naturalness, clarity and child-friendly delivery; **the owner gives final approval.** Roles only: no names or contact details in this repository. The sheet stays wording only and documentation only until the wording is approved; **no contract and no recording before that and before the recording and usage rights are agreed.**

- **All Marathi wording and all pronunciation in this sheet require approval by a qualified Marathi language educator and a native speaker, and then by the owner, before any recording.** The engineer is not a qualified Marathi speaker. No row is approved. Where the sheet says "source: on-screen string" the text is what the app already shows (also unreviewed, see `docs/review-needed.md`). Where it says "source: DRAFT" the engineer proposed it only so there is something to review; the educator may rewrite it completely.
- **No pronunciation is given or decided here.** There is no phonetic spelling, no romanisation of the Marathi and no transcription. The "reviewer to confirm" columns are **questions** for the educator and the native speaker, not answers. The pronunciation that the artist will be asked to follow is whatever the educator and native speaker write in their approved version of this sheet.
- Letters are **not** in this sheet (decision D2). No other lesson's words are in this sheet.
- Asset ids follow the A1 grammar `<locale>.<speaker>.<category>.<key>`. The ids for item words and lesson titles already exist as `planned` entries in `audio-src/mr-IN/manifest.json`; the ids for prompts and Gajju lines will be added (metadata only) in A3 step 2, after this sheet and the A3 plan are approved.

## 1. The pilot at a glance (28 clips)

| Group | Voice | Clips | Section |
|---|---|---|---|
| Fixed prompts | Narrator | 6 | 3.1 |
| Lesson titles (`numbers-01`, `colors-01`) | Narrator | 2 | 3.2 |
| Item words: numbers 1 to 5 | Narrator | 5 | 3.3 |
| Item words: five colours | Narrator | 5 | 3.3 |
| Reactions | Gajju | 10 | 4 |
| **Total** | | **28** | |

**Count:** 12 of these ids already exist as `planned` entries in the manifest (10 item words, 2 titles) and 16 are new (6 prompts, 10 Gajju lines): 12 + 16 = 28. A 17th new planned asset, `mr-IN.narrator.prompt.pick-answer`, is registered but **on hold and not recorded in the pilot** (the on-screen question header). Details: `MILESTONE_4_A3_PLAN.md` section 3.1. Optional comparison sentences that are **not for the app**: section 5.

## 2. Voices and the rules that apply to every row

| Voice | Who | Rules |
|---|---|---|
| **Narrator** (`narrator`) | An adult native Marathi speaker | Teaches every word, title and instruction. Warm, calm, clear, unhurried; a kind teacher, not a newsreader and not a cartoon. One artist, one room, one microphone chain for all narrator clips. Accent to be agreed with the owner. |
| **Gajju** (`gajju`) | An adult native Marathi speaker performing a friendly baby elephant | Cheerful, playful, a little silly, always kind. The character comes from **performance** (energy, rhythm, a smile in the voice), **not** from pitch-shifting or heavy processing. Gajju **never teaches a word, never gives an instruction the child needs, and is never sad or disappointed** when a child makes a mistake. His lines contain no item word. |

The app addresses the child informally ("तू") in the completion message; the narrator's instructions are in the polite plural or neutral imperative ("ठेवा", "करा"). **Question for the educator: is this mix right, or should every line use one register?**

## 3. Narrator

### 3.1 Fixed prompts (6)

| Asset id | Marathi draft text | Source | Where it plays | Intended delivery |
|---|---|---|---|---|
| `mr-IN.narrator.prompt.welcome` | चला, हे नवीन शिकूया! | on-screen string (`lessons.welcomeLine`) | After the lesson title, when the child taps the speaker on the welcome step | Warm and inviting, a gentle smile, not shouting; about 2 s |
| `mr-IN.narrator.prompt.explore` | प्रत्येकावर बोट ठेवा | on-screen string (`lessons.exploreHint`) | The explore step's speaker | Calm, clear instruction; unhurried; about 2 s |
| `mr-IN.narrator.prompt.pick-name` | याचं नाव काय आहे? | DRAFT (review sheet Part D) | A question that shows a picture or symbol and asks for its name | Curious and friendly; a natural question, not a test; about 2 s |
| `mr-IN.narrator.prompt.pick-picture-suffix` | कुठे आहे? | DRAFT (review sheet Part D; the "..." there is the item word, which is a separate clip) | Played right after an item word: "[word] कुठे आहे?" | A natural continuation of a question; see the notes below; about 1 s |
| `mr-IN.narrator.prompt.review` | चला, पुन्हा बघूया | DRAFT (review sheet Part D) | The first line of the review step, after mistakes | Gentle and encouraging, no disappointment; about 2 s |
| `mr-IN.narrator.prompt.try-again` | पुन्हा प्रयत्न करा | on-screen string (`lessons.tryAgain`) | After a wrong tap, only when Gajju's voice is switched off; also the speaker for the on-screen text | Kind and light, never a reprimand; about 1.5 s |

Reviewer to confirm (questions, not answers):
1. Is each line natural, correct and suitable for a child aged 2 to 8? Rewrite any that are not.
2. `pick-picture-suffix`: does "कुठे आहे?" work after **every** pilot item word (the five numbers and the five colours), or does any word need another form (singular or plural, a different verb)? If any word needs a different form, say what, so the plan can record whole sentences instead.
3. `pick-picture-suffix` is recorded alone and joined to a word clip by the app with a short gap. Can the two be joined without sounding broken, or should the question forms be recorded as whole sentences? (Section 5 gives comparison sentences to help decide.)
4. Which form is right in a question, `याचं` or another spelling or form? Is the question-ending intonation to be given in a note for the artist?

### 3.2 Lesson titles (2)

The written titles are numerals ("अंक १"). **The spoken form is the educator's to decide** (the manifest keeps the transcript empty until then).

| Asset id | Written title in the app | Proposed spoken form (DRAFT; the educator decides) | Where it plays | Intended delivery |
|---|---|---|---|---|
| `mr-IN.narrator.title.numbers-01` | अंक १ | अंक एक | The welcome step's speaker, before `prompt.welcome` | Clear and friendly, like announcing a topic; about 1.5 s |
| `mr-IN.narrator.title.colors-01` | रंग १ | रंग एक | the same | the same |

Reviewer to confirm: the spoken form of each title (for example whether the numeral is read as a cardinal or in another form), and that the two titles are said in the same pattern.

### 3.3 Item words (10)

Each word is said **alone, once per take, clearly and slowly, at the same pace and in the same way every time**. A word is later joined to "कुठे आहे?" in the name-to-picture question and is said on its own at every other use, so it is recorded in the plain form only. **No word is to be recorded as part of a sentence.**

Numbers (`numbers-01`; shown in the app with the numeral):

| Asset id | Word (the app's item name) | Numeral shown | Reviewer to confirm |
|---|---|---|---|
| `mr-IN.narrator.word.numbers.1` | एक | १ | One agreed spoken form; any note for the artist on the first sound |
| `mr-IN.narrator.word.numbers.2` | दोन | २ | One agreed spoken form |
| `mr-IN.narrator.word.numbers.3` | तीन | ३ | How the long vowel is to be held; one agreed spoken form |
| `mr-IN.narrator.word.numbers.4` | चार | ४ | Which sound is wanted for the first consonant (the educator states it; the engineer does not) |
| `mr-IN.narrator.word.numbers.5` | पाच | ५ | Which sound is wanted for the final consonant (the educator states it) |

Colours (`colors-01`; shown in the app as a colour swatch):

| Asset id | Word (the app's item name) | Reviewer to confirm |
|---|---|---|
| `mr-IN.narrator.word.colors.red` | लाल | One agreed spoken form |
| `mr-IN.narrator.word.colors.blue` | निळा | How the letter ळ is to be said and kept distinct from ल (the educator states it) |
| `mr-IN.narrator.word.colors.green` | हिरवा | The agreed spoken form of the final syllables |
| `mr-IN.narrator.word.colors.yellow` | पिवळा | How the letter ळ is to be said; the agreed spoken form of the middle consonant |
| `mr-IN.narrator.word.colors.orange` | नारिंगी | How the nasal mark (अनुस्वार) is to be said; the agreed spoken form |

Delivery for all ten: neutral and warm, the word clearly in the middle of the take, slow, **a falling or settled ending is acceptable but must be the same for every word**; about 1 s each including the silence at the edges. Two takes for any word the artist finds difficult; the artist labels the chosen take.
General questions for the educator: are these the right everyday words for a young child (for example is "नारिंगी" the colour name you want), and is one standard accent right for all of them?

## 4. Gajju (10 lines)

Gajju speaks only after the child's own answer or at the end of a lesson. **None of these may contain an item word** (the numbers and colour names above): the app will check this against the approved transcripts.

| Asset id | Marathi draft text | Source | Where it plays | Intended emotion and delivery |
|---|---|---|---|---|
| `mr-IN.gajju.reaction.correct.a` | बरोबर! शाबास! | on-screen string (`lessons.correct`) | A right answer | Delighted, short, bright; about 1.5 s |
| `mr-IN.gajju.reaction.correct.b` | वा! खूप छान! | DRAFT | A right answer (variety) | Excited and playful, a laugh in the voice; about 1.5 s |
| `mr-IN.gajju.reaction.correct.c` | अगदी बरोबर! | DRAFT | A right answer (variety) | Proud and cheerful; about 1.5 s |
| `mr-IN.gajju.reaction.correct.d` | छान जमलं तुला! | DRAFT | A right answer (variety) | Warm and pleased, praising the effort; about 1.5 s |
| `mr-IN.gajju.reaction.retry.a` | चल, पुन्हा बघूया! | DRAFT | A wrong tap | Gentle, encouraging, unhurried; **never disappointed**; about 1.5 s |
| `mr-IN.gajju.reaction.retry.b` | जमेल, जमेल! पुन्हा प्रयत्न कर! | DRAFT | A wrong tap (variety) | Kind and confident, "you can do it"; about 2.5 s |
| `mr-IN.gajju.reaction.retry.c` | हरकत नाही, पुन्हा करून बघ! | DRAFT | A wrong tap (variety) | Light and reassuring, a smile in the voice; about 2.5 s |
| `mr-IN.gajju.reaction.finish.one-star` | छान प्रयत्न केलास! चल, पुन्हा खेळूया! | DRAFT | The end of a lesson with 1 star | Warm and encouraging, inviting another go; about 3 s |
| `mr-IN.gajju.reaction.finish.two-stars` | वा! खूपच छान केलंस! चल, आणखी छान करूया! | DRAFT | The end of a lesson with 2 stars | Pleased and playful; about 3 s |
| `mr-IN.gajju.reaction.finish.three-stars` | शाबास! तू हा धडा खूप छान पूर्ण केलास! | on-screen string (`lessons.completeMessage`, with the title word "शाबास!") | The end of a lesson with 3 stars | Proud and celebratory, the biggest energy of the set; about 3 s |

Reviewer to confirm (questions):
1. Is each DRAFT line natural Marathi for a friendly baby elephant speaking to a child, and kind in tone? Rewrite freely; keep each short.
2. Does any line sound like blame or disappointment, or praise the child's cleverness rather than effort? (The retry lines are meant to be gentle; line `correct.d` praises effort.)
3. Is the informal register ("तू", "कर", "बघ") right for Gajju, and does it fit with the narrator's register (section 2)?
4. Are four cheers, three retries and three finish lines enough variety for the pilot?
5. Does any line contain a word that is, or sounds like, a number or colour name used in the lessons (not allowed)?

## 5. Optional comparison sentences (NOT for the app, not in the manifest)

To judge whether a word clip followed by "कुठे आहे?" sounds natural, the studio may record these two as **whole sentences**, labelled **`comparison-only`**, delivered with the pilot but **never** promoted, approved or bundled:

| Label | Marathi draft | Use |
|---|---|---|
| `comparison-only.sentence.red` | लाल कुठे आहे? | Compared by the educator with `word.colors.red` + `prompt.pick-picture-suffix` joined by the app |
| `comparison-only.sentence.three` | तीन कुठे आहे? | Compared with `word.numbers.3` + `prompt.pick-picture-suffix` |

If the joined clips sound broken, the plan records whole question sentences in A4 (a manifest and mapping change). These two sentences need the same approvals as everything else before being recorded.

## 6. Delivery, recording and file guidance (from the recording brief; the studio receives the approved version)

- **Room and chain:** treated booth or studio; the same room, microphone, preamp and distance for every session of a voice.
- **Master format:** WAV, 48 kHz, 24-bit, mono, **one file per clip**; peaks about -3 dBFS, no clipping, noise floor below -60 dB, no hum, echo, mouth clicks or breath noise; delivery loudness about -16 LUFS integrated per clip, true peak -1 dBTP, so both voices sit at the same level.
- **Edges:** 80 to 120 ms of silence before, 150 to 250 ms after, no clicks.
- **Takes:** every clip is its own take (never cut from running speech); a difficult word gets two takes; the artist labels the chosen take; the artist raises any doubt in writing instead of changing words.
- **Pace:** slow and clear; every repeat of the same word is read the same way.
- **Names:** each master file is named by its **asset id** plus the take, for example `mr-IN.narrator.word.numbers.1.take1.wav`.
- **Gajju:** performed live, no pitch-shifting; a light, consistent finish (level and a touch of warmth) is allowed.
- **Masters never enter the repository** (decision D9): the studio keeps its originals and the owner keeps a separate private backup (`audio-handover.md`). The repository gets only the approved `.m4a` (AAC-LC, mono, 48 kHz, about 64 kbps, the final bitrate decided by the pilot's listening test).
- No text-to-speech, cloned or synthetic voice is used, and no recording of any kind is used before it is approved.

## 7. Approval workflow and sign-off

1. **Wording** (this sheet): the educator and a native-speaker reviewer mark every row **approve**, **approve with changes** (and write the changed text and any pronunciation note) or **reject**; the owner approves. Only then is the sheet sent to the studio, and only then does recording start.
2. **Each recording** is then reviewed clip by clip (technical, native-speaker pronunciation, educator) and approved by the owner; the approvals and their references are recorded in the manifest by a person (A1 workflow). **A clip is not used in the app until all four are recorded.**
3. Reviewers' names, contracts and personal details never go in the repository; only a role and a reference (`audio-handover.md`).

| Role | Decision on the wording of this sheet (approve / approve with changes / reject) | Reference | Date |
|---|---|---|---|
| Marathi language educator | | | |
| Native-speaker reviewer | | | |
| Product owner | | | |

**Status of this sheet: DRAFT. No row is approved. Recording is not authorised.**
