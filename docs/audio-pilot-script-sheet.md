# Pilot script sheet, revision 2 (A3.3 Pilot Script Review): ALL WORDING IS DRAFT / UNAPPROVED

> **DRAFT / UNAPPROVED.** Every Marathi line, every English gloss and every delivery note in this sheet is a draft for review. **No clip is approved. Nothing here may be recorded, copied into the manifest or used by a studio.** Recording is a later phase and is not authorised. Sign-off status is kept per clip in `audio-pilot-review-log.md`.

Revision 2 (2026-12-05). Written by the engineer for the owner. It supports `MILESTONE_4_A3_PLAN.md` (section 3) and extends the review sheet an educator already uses (`audio-pronunciation-review.md`, Parts B, C and D). Revision 1 (2026-12-03) held the same wording; revision 2 adds the per-clip columns, the in-context review (section 5), the reset rule and the sign-off log. **The wording lives only in this document** (decision A96); the manifest keeps transcripts null.

## 0. Read this first

**Milestone numbering (decision A96):** A3.3 is this **Pilot Script Review**; **A3.4 is voice artist casting and contracts** (not started, not authorised); recording is a later phase that needs its own authorisation.

**Reviewers, in this order (owner's decision, 2026-12-03):** (1) a **qualified Marathi language educator** reviews educational correctness and pronunciation; (2) a **native Marathi speaker** reviews naturalness, clarity and child-friendly delivery; (3) **the owner** gives final approval. Roles only: no names or contact details in this repository.

- **All Marathi wording and all pronunciation require approval by the educator, then the native speaker, then the owner, before any recording.** The engineer is not a qualified Marathi speaker. Where the source says "on-screen string" the text is what the app already shows (also unreviewed, see `docs/review-needed.md`); where it says "DRAFT" the engineer proposed it so there is something to review, and the educator may rewrite it completely.
- **English glosses are the engineer's own, non-authoritative aids for the owner and reviewers. They are not approved translations** and are never used by the app or the manifest.
- **No pronunciation is given or decided here.** No phonetic spelling, no romanisation, no transcription. The "reviewer to confirm" items are **questions**; the pronunciation an artist will follow is whatever the reviewers write in the approved version.
- Letters are **not** in this sheet (decision D2); no other lesson's words are in it.
- Asset ids follow the A1 grammar `<locale>.<speaker>.<category>.<key>`. All 28 exist in `audio-src/mr-IN/manifest.json` as `planned` (A3.2, decision A95) and are the ids the lesson mapping asks for; a test keeps this sheet, the manifest and the mapping in step.

## 1. The pilot at a glance (28 clips)

| Group | Voice | Clips | Section |
|---|---|---|---|
| Fixed prompts | Narrator | 6 | 3.1 |
| Lesson titles (`numbers-01`, `colors-01`) | Narrator | 2 | 3.2 |
| Item words: numbers 1 to 5 | Narrator | 5 | 3.3 |
| Item words: five colours | Narrator | 5 | 3.3 |
| Reactions | Gajju | 10 | 4 |
| **Total** | | **28** | |

`mr-IN.narrator.prompt.pick-answer` is registered but **held, outside the pilot** (required for release only) and has no row here. The two comparison sentences (section 6) are review aids only and **do not count** toward the 28.

## 2. Voices and the rules that apply to every row

| Voice | Who | Rules |
|---|---|---|
| **Narrator** (`narrator`) | An adult native Marathi speaker | Teaches every word, title and instruction. Warm, calm, clear, unhurried; a kind teacher, not a newsreader and not a cartoon. One artist, one room, one microphone chain for all narrator clips. Accent to be agreed with the owner. |
| **Gajju** (`gajju`) | An adult native Marathi speaker performing a friendly baby elephant | Cheerful, playful, a little silly, always kind. The character comes from **performance**, not from pitch-shifting or heavy processing. Gajju **never teaches a word, never gives an instruction the child needs, and is never sad or disappointed** when a child makes a mistake. His lines contain no item word. |

The app addresses the child informally ("तू") in the completion message; the narrator's instructions are in the polite plural or neutral imperative ("ठेवा", "करा"). **Question for the educator: is this mix right, or should every line use one register?**

**Recording type:** *standalone* = a clip that makes sense and is recorded on its own, in a plain take; *standalone performed line* = recorded alone but with the emotion the character needs; *contextual* = the delivery depends on what is heard before or after it, so it is judged and may be recorded in that context.

## 3. Narrator

### 3.1 Fixed prompts (6)

| Asset id | Status | Purpose | Screen and context | Marathi DRAFT | English gloss (engineer, NOT authoritative) | Intended delivery | Recording type | Source of the wording |
|---|---|---|---|---|---|---|---|---|
| `mr-IN.narrator.prompt.welcome` | **DRAFT / UNAPPROVED** | Invite the child into the lesson | Welcome step; the speaker, played right after the lesson title | चला, हे नवीन शिकूया! | Come, let us learn this new thing! | Warm and inviting, a gentle smile, not shouting; about 2 s | Standalone line, but heard straight after the title clip (see 5.1) | On-screen string `lessons.welcomeLine` |
| `mr-IN.narrator.prompt.explore` | **DRAFT / UNAPPROVED** | Tell the child to touch each item | Explore step; the speaker | प्रत्येकावर बोट ठेवा | Put a finger on each one. | Calm, clear instruction; unhurried; about 2 s | Standalone | On-screen string `lessons.exploreHint` |
| `mr-IN.narrator.prompt.pick-name` | **DRAFT / UNAPPROVED** | Ask for the name of the picture or symbol shown | A question that shows a picture or symbol | याचं नाव काय आहे? | What is the name of this one? | Curious and friendly; a natural question, not a test; about 2 s | Standalone; after `prompt.review` in the review step (see 5.3) | DRAFT (review sheet Part D) |
| `mr-IN.narrator.prompt.pick-picture-suffix` | **DRAFT / UNAPPROVED** | Ask the child to find the item just named | Name-to-picture question; played straight after the item word: "[word] कुठे आहे?" | कुठे आहे? | Where is it? | A natural continuation of a question that began with a word; about 1 s | CONTEXTUAL fragment: must continue from a word clip (see 5.2) | DRAFT (the word before it is a separate clip) |
| `mr-IN.narrator.prompt.review` | **DRAFT / UNAPPROVED** | Introduce the review of missed items | First line of the review step, after mistakes | चला, पुन्हा बघूया | Come, let us look again. | Gentle and encouraging, no disappointment; about 2 s | Standalone; followed by `prompt.pick-name` (see 5.3) | DRAFT (review sheet Part D) |
| `mr-IN.narrator.prompt.try-again` | **DRAFT / UNAPPROVED** | Invite another try after a wrong tap when Gajju's voice is off; also the speaker for the on-screen text | Wrong tap with the character voice switched off | पुन्हा प्रयत्न करा | Please try again. | Kind and light, never a reprimand; about 1.5 s | Standalone | On-screen string `lessons.tryAgain` |

Reviewer to confirm (questions, not answers):
1. Is each line natural, correct and suitable for a child aged 2 to 8? Rewrite any that are not.
2. `pick-picture-suffix`: does "कुठे आहे?" work after **every** pilot item word (five numbers, five colours), or does any need another form (singular or plural, a different verb)? If so, say what, so the plan can record whole sentences.
3. `pick-picture-suffix` is recorded alone and joined to a word clip by the app with a short gap. Can the two be joined without sounding broken, or should the question forms be whole sentences? (Section 6 gives comparison sentences to help decide.)
4. Which form is right in a question, `याचं` or another spelling or form? Is the question-ending intonation to be given in a note for the artist?
5. `try-again` uses a polite form and the Gajju retry lines an informal one: one register or two?

### 3.2 Lesson titles (2)

The written titles are numerals ("अंक १", "रंग १"). **The spoken form is the educator's to decide**; the manifest keeps the transcript empty.

| Asset id | Status | Purpose | Screen and context | Marathi DRAFT | English gloss (engineer, NOT authoritative) | Intended delivery | Recording type | Source of the wording |
|---|---|---|---|---|---|---|---|---|
| `mr-IN.narrator.title.numbers-01` | **DRAFT / UNAPPROVED** | Announce the lesson topic | Welcome step; the speaker, before `prompt.welcome`. The app shows "अंक १" | अंक एक | Numbers, one | Clear and friendly, like announcing a topic; about 1.5 s | Standalone; always followed by `prompt.welcome` (see 5.1) | DRAFT; the spoken form of the numeral is the educator's decision |
| `mr-IN.narrator.title.colors-01` | **DRAFT / UNAPPROVED** | Announce the lesson topic | Welcome step; the speaker, before `prompt.welcome`. The app shows "रंग १" | रंग एक | Colours, one | The same as the numbers title; both titles use one pattern | Standalone; always followed by `prompt.welcome` (see 5.1) | DRAFT; the spoken form of the numeral is the educator's decision |

Reviewer to confirm: the spoken form of each title (for example whether the numeral is read as a cardinal or in another form) and that both titles use the same pattern.

### 3.3 Item words (10)

Each word is said **alone, once per take, clearly and slowly, at the same pace and in the same way every time**. A word is later joined to "कुठे आहे?" in the name-to-picture question and is said on its own at every other use, so it is recorded in the plain form only. **No word is recorded as part of a sentence.**

| Asset id | Status | Purpose | Screen and context | Marathi DRAFT | English gloss (engineer, NOT authoritative) | Intended delivery | Recording type | Source of the wording |
|---|---|---|---|---|---|---|---|---|
| `mr-IN.narrator.word.numbers.1` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows १); said alone, and also joined to `prompt.pick-picture-suffix` | एक | one | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.numbers.2` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows २); said alone, and also joined to `prompt.pick-picture-suffix` | दोन | two | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.numbers.3` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows ३); said alone, and also joined to `prompt.pick-picture-suffix` | तीन | three | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.numbers.4` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows ४); said alone, and also joined to `prompt.pick-picture-suffix` | चार | four | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.numbers.5` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows ५); said alone, and also joined to `prompt.pick-picture-suffix` | पाच | five | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.colors.red` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows a red swatch); said alone, and also joined to `prompt.pick-picture-suffix` | लाल | red | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.colors.blue` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows a blue swatch); said alone, and also joined to `prompt.pick-picture-suffix` | निळा | blue | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.colors.green` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows a green swatch); said alone, and also joined to `prompt.pick-picture-suffix` | हिरवा | green | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.colors.yellow` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows a yellow swatch); said alone, and also joined to `prompt.pick-picture-suffix` | पिवळा | yellow | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |
| `mr-IN.narrator.word.colors.orange` | **DRAFT / UNAPPROVED** | Teach the item name | Present step, explore taps, name questions and answers (the app shows an orange swatch); said alone, and also joined to `prompt.pick-picture-suffix` | नारिंगी | orange | Neutral and warm, the word clearly in the middle of the take, slow; a falling or settled ending is acceptable but must be the same for every word; about 1 s including the edges | Standalone, plain form only; never recorded inside a sentence | The app's item name (content) |

Questions for the educator (letter and sound conventions; the engineer states no answers):
- `numbers.1`: one agreed spoken form; any note for the artist on the first sound.
- `numbers.2`: one agreed spoken form.
- `numbers.3`: how the long vowel is to be held; one agreed spoken form.
- `numbers.4`: which sound is wanted for the first consonant.
- `numbers.5`: which sound is wanted for the final consonant.
- `colors.red`: one agreed spoken form.
- `colors.blue`: how the letter ळ is to be said and kept distinct from ल.
- `colors.green`: the agreed spoken form of the final syllables.
- `colors.yellow`: how the letter ळ is to be said; the agreed spoken form of the middle consonant.
- `colors.orange`: how the nasal mark (अनुस्वार) is to be said; the agreed spoken form.
- Whatever is decided for these sounds must not contradict the letter-sound convention the educator will later decide (D2, deferred).
- Are these the right everyday words for a young child (for example is "नारिंगी" the colour name wanted), and is one standard accent right for all of them?

Delivery for all ten: neutral and warm, the word clearly in the middle of the take, slow, **a falling or settled ending is acceptable but must be the same for every word**; about 1 s each including the silence at the edges. Two takes for any word the artist finds difficult; the artist labels the chosen take.

## 4. Gajju (10 lines)

Gajju speaks only after the child's own answer or at the end of a lesson. **None of these may contain an item word** (the numbers and colour names above): the test of this sheet checks it, and the app will check the approved transcripts later.

| Asset id | Status | Purpose | Screen and context | Marathi DRAFT | English gloss (engineer, NOT authoritative) | Intended delivery | Recording type | Source of the wording |
|---|---|---|---|---|---|---|---|---|
| `mr-IN.gajju.reaction.correct.a` | **DRAFT / UNAPPROVED** | Cheer a right answer | After a right answer | बरोबर! शाबास! | Right! Well done! | Delighted, short, bright; about 1.5 s | Standalone performed line | On-screen string `lessons.correct` |
| `mr-IN.gajju.reaction.correct.b` | **DRAFT / UNAPPROVED** | Cheer a right answer (variety) | After a right answer | वा! खूप छान! | Wow! Very nice! | Excited and playful, a laugh in the voice; about 1.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.correct.c` | **DRAFT / UNAPPROVED** | Cheer a right answer (variety) | After a right answer | अगदी बरोबर! | Exactly right! | Proud and cheerful; about 1.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.correct.d` | **DRAFT / UNAPPROVED** | Praise the effort after a right answer (variety) | After a right answer | छान जमलं तुला! | You managed that nicely! | Warm and pleased, praising the effort; about 1.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.retry.a` | **DRAFT / UNAPPROVED** | Encourage after a wrong tap | After a wrong tap | चल, पुन्हा बघूया! | Come on, let us look again! | Gentle, encouraging, unhurried; never disappointed; about 1.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.retry.b` | **DRAFT / UNAPPROVED** | Encourage after a wrong tap (variety) | After a wrong tap | जमेल, जमेल! पुन्हा प्रयत्न कर! | You will manage it! Try again! | Kind and confident, "you can do it"; about 2.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.retry.c` | **DRAFT / UNAPPROVED** | Reassure after a wrong tap (variety) | After a wrong tap | हरकत नाही, पुन्हा करून बघ! | No problem, do it again and see! | Light and reassuring, a smile in the voice; about 2.5 s | Standalone performed line | DRAFT |
| `mr-IN.gajju.reaction.finish.one-star` | **DRAFT / UNAPPROVED** | Close a lesson that earned 1 star | Completion step; played from the speaker. The app shows the stars, the title "शाबास!" and the message | छान प्रयत्न केलास! चल, पुन्हा खेळूया! | You tried well! Come, let us play again! | Warm and encouraging, inviting another go; about 3 s | Standalone performed line, heard with the stars on screen | DRAFT |
| `mr-IN.gajju.reaction.finish.two-stars` | **DRAFT / UNAPPROVED** | Close a lesson that earned 2 stars | Completion step; played from the speaker | वा! खूपच छान केलंस! चल, आणखी छान करूया! | Wow! You did very well! Come, let us do even better! | Pleased and playful; about 3 s | Standalone performed line, heard with the stars on screen | DRAFT |
| `mr-IN.gajju.reaction.finish.three-stars` | **DRAFT / UNAPPROVED** | Close a lesson that earned 3 stars | Completion step; played from the speaker. See 4.1: the draft spoken line is NOT the app's on-screen text word for word | शाबास! तू हा धडा खूप छान पूर्ण केलास! | Well done! You completed this lesson very well! | Proud and celebratory, the biggest energy of the set; about 3 s | Standalone performed line, heard with three stars on screen | DRAFT, composed from `lessons.completeTitle` + `lessons.completeMessage` (see 4.1) |

### 4.1 `finish.three-stars`: the draft spoken line versus the app's on-screen text

The completion step shows **two separate on-screen texts**: the title `lessons.completeTitle` ("शाबास!") and the message `lessons.completeMessage` ("तू हा धडा खूप छान पूर्ण केलास!"), above the stars. The draft **spoken** line joins them into one sentence ("शाबास! तू हा धडा खूप छान पूर्ण केलास!"), which is **not** an on-screen string word for word. Reviewers must judge the **complete intended spoken sentence in context**, with the stars, the title and the message on screen, and say whether one spoken sentence, two clips or different wording is right. If they change the spoken line, the on-screen text is a separate decision (owner, content review), not changed here. The one-star and two-stars lines are draft only and have no on-screen counterpart.

Reviewer to confirm (questions):
1. Is each DRAFT line natural Marathi for a friendly baby elephant speaking to a child, and kind in tone? Rewrite freely; keep each short.
2. Does any line sound like blame or disappointment, or praise cleverness rather than effort? (The retry lines are meant to be gentle; `correct.d` praises effort.)
3. Is the informal register ("तू", "कर", "बघ") right for Gajju, and does it fit the narrator's register (section 2)?
4. `retry.b` and `retry.c` contain "try again" encouragement: is that an instruction the child needs (not allowed for Gajju by the rule above) or only encouragement?
5. Are four cheers, three retries and three finish lines enough variety for the pilot?
6. Does any line contain a word that is, or sounds like, a number or colour name used in the lessons (not allowed)?

## 5. Lines that must be reviewed together (contextual delivery)

All 28 clips are separate files. These four situations are heard back to back in the app, so reviewers judge the clips **together**, not only one by one:

1. **5.1 Title then welcome:** `title.numbers-01` or `title.colors-01`, then `prompt.welcome`. Does the pair sound like one natural opening?
2. **5.2 Word then question:** an item word, then `prompt.pick-picture-suffix` ("[word] कुठे आहे?"). Is `pick-picture-suffix` a clip that can follow every word, with the right question intonation?
3. **5.3 Review then question:** `prompt.review`, then `prompt.pick-name`.
4. **5.4 Word then Gajju reaction:** the tapped item word, then a `correct` or `retry` line. Natural, not tiring, never blaming? The pilot measures this sequence against the approved thresholds (median at most 3.5 s, maximum at most 5 s, never at the cost of natural delivery); it can only be judged on real recordings, after recording is authorised.

Only `pick-picture-suffix` is a **contextual fragment** (it cannot stand alone). Everything else is standalone, and the Gajju lines are standalone performed lines.

## 6. Optional comparison sentences (review aids ONLY: NOT clips, NOT in the manifest, NOT in the 28)

To judge whether a word clip followed by "कुठे आहे?" sounds natural, a studio may later record these two as **whole sentences**, labelled **`comparison-only`**, delivered with the pilot but **never** promoted, approved, bundled or added to the manifest. They need the same wording approvals as everything else before being recorded.

| Label | Marathi DRAFT | English gloss (engineer, NOT authoritative) | Use |
|---|---|---|---|
| `comparison-only.sentence.red` | लाल कुठे आहे? | Where is red? | Compared by the educator with `word.colors.red` + `prompt.pick-picture-suffix` joined by the app |
| `comparison-only.sentence.three` | तीन कुठे आहे? | Where is three? | Compared with `word.numbers.3` + `prompt.pick-picture-suffix` |

If the joined clips sound broken, the plan records whole question sentences in a later phase (a manifest and mapping change that needs its own authorisation).

## 7. Approval workflow and the reset rule

**Order for each of the 28 clips:** (1) **educator**, (2) **native speaker**, (3) **owner**. A reviewer marks each clip **approve**, **approve with changes** (writing the changed text and any pronunciation note), **rewrite** or **reject**. A later stage starts only when the earlier one is done for that clip. The native speaker cannot overrule the educator on correctness; a disagreement goes back to the educator, then to the owner.

**Reset rule:** **any change to a clip's wording after a review stage resets every later approval for that clip** (a change after the educator resets the native speaker and the owner; a change after the native speaker resets the owner). The sheet revision and date are recorded with each decision in `audio-pilot-review-log.md`, so an approval always names the exact wording it covered.

**Two different approvals.** (a) *Wording approval* is what this phase collects, in documents only. (b) *Recording approval* is later, per clip in the manifest (technical, pronunciation, educator, owner), after a recording exists and only by a separately authorised step; the manifest's transcripts stay null and no asset becomes approved before then.

Reviewers' names, contracts and personal details never go in the repository; only a role and a reference (`audio-handover.md`).

## 8. Delivery, recording and file guidance (from the recording brief; the studio receives the approved version)

- **Room and chain:** treated booth or studio; the same room, microphone, preamp and distance for every session of a voice.
- **Master format:** WAV, 48 kHz, 24-bit, mono, **one file per clip**; peaks about -3 dBFS, no clipping, noise floor below -60 dB, no hum, echo, mouth clicks or breath noise; delivery loudness about -16 LUFS integrated per clip, true peak -1 dBTP, so both voices sit at the same level.
- **Edges:** 80 to 120 ms of silence before, 150 to 250 ms after, no clicks.
- **Takes:** every clip is its own take (never cut from running speech); a difficult word gets two takes; the artist labels the chosen take; the artist raises any doubt in writing instead of changing words.
- **Pace:** slow and clear; every repeat of the same word is read the same way.
- **Names:** each master file is named by its **asset id** plus the take, for example `mr-IN.narrator.word.numbers.1.take1.wav`.
- **Gajju:** performed live, no pitch-shifting; a light, consistent finish (level and a touch of warmth) is allowed.
- **Masters never enter the repository** (decision D9): the studio keeps its originals and the owner keeps a separate private backup (`audio-handover.md`). The repository gets only the approved `.m4a` (AAC-LC, mono, 48 kHz, about 64 kbps, the final bitrate decided by the pilot's listening test).
- No text-to-speech, cloned or synthetic voice is used, and no recording of any kind is used before it is approved.


**Status of this sheet: DRAFT / UNAPPROVED. No clip is approved. Recording is not authorised.**
