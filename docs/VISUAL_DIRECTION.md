# Visual direction and design proposal (for owner review)

Status: **proposal, not yet approved.** No code was changed to produce it. Names, wording, hex values and
numbers marked *proposed* are the engineer's suggestions. Nothing here is a final character design.

References supplied by the owner:

1. **The latest 3D concept mockup**: six screens (Home, learning categories, flashcard, question, completion,
   progress) **with Gajju and Mithu** on every child screen. This is the **official visual direction**: the
   feeling, the world, the level of finish. **The earlier mockup, which omitted Gajju and Mithu, is superseded and
   is not used.**
2. **Current application screenshot** (the vyanjan 1 introduction): what exists today.

The mockup is an AI-generated picture. It sets the target *look*. It is not a source of truth for Marathi text,
letter groupings, question types, character models or layout measurements (see section 1.3).

### Agreed character roles (owner-confirmed)

| Character | Role |
|---|---|
| **Gajju** | Friendly blue baby elephant. Main learning companion and the face of the app. |
| **Mithu** | Small blue bird. Gajju's playful companion and helper. |
| **Chintu** | Human boy. |
| **Gauri** | Human girl. |

Detailed artwork, appearance, poses and expressions are **not decided here**. They are finalized in the
visual-design process (model sheets), and the mockup's drawings of the characters are concept references only.
Everything below that describes a pose or behaviour is a requirement for that process to cover, not a design.

### Milestone mapping used in this document (owner-confirmed)

| Milestone | Scope |
|---|---|
| M4 | Audio and narration |
| M5 | Characters, artwork and visual experience |
| M6 | Games, tracing and rewards |
| M7 | Parent dashboard and monetization |
| M8 | QA, performance and privacy |
| M9 | Beta and public launch |

There is no M10. **Checkpoint C4 (hardening and Milestone 3 close-out) is separate from this table and does not
include any of the visual redesign.** (Note: the older table in `docs/IMPLEMENTATION_PLAN.md` numbers milestones
differently, 14 rows; it has since been replaced by this mapping.)

---

## 0. Summary

| Question | Answer |
|---|---|
| How far is the app from the target? | The **learning logic, data, content structure, progress saving, profiles and parent area are done and stay.** Almost **everything the child sees and hears is still to be built**: the world, characters, artwork, motion, sound and navigation. |
| Biggest dependency | **Artwork.** Almost no screen can be finished until the characters, backgrounds and illustrations exist and are approved. |
| Biggest risk | A fully 3D-rendered look on low-end Android phones: memory, install size and frame rate (section 3.5). |
| Biggest open question | **How the 3D look is produced** (pre-rendered 3D images used as poses and sprites, versus rigged animation, versus a real-time 3D engine). Recommendation: pre-rendered 3D art, section 3.5. |
| What can start before artwork exists | The design system in code (tokens, fonts, components with placeholders), the artwork registry (C4), navigation structure, screen layouts with placeholder boxes, and all text that sits on top of art. |

---

## 1. Inspection: what exists against the target

### 1.1 What the current build looks like (second screenshot)

A flat cream background, a very wide white "मागे" (Back) bar that is the largest element on screen, a thin teal
progress bar, a title, one line of text, five plain orange letter tiles that wrap onto a second row, one orange
"सुरू" button, and about 60% of the screen empty. There is no character, no scene, no illustration and no motion.
It is functionally correct and visually the "basic educational app" the owner wants to avoid. It was never meant
to be the final look: the colours are documented placeholders (`src/ui/theme/tokens.ts`: "the final palette has
not been approved").

### 1.2 Status of every area

Legend: **Done** = implemented and tested. **Redesign** = exists, needs the new look. **New art** = cannot be
built without artwork. **New function** = new behaviour/code beyond looks. **Later** = can wait.

| Area | Today | Needed for the target | Status |
|---|---|---|---|
| Lesson engine, 8-step flow, flashcard/explore/multiple-choice | Pure TypeScript, tested | Nothing for the look; **unchanged** | Done |
| Content DB, authoring, availability rule | Done, 14 of 25 lessons available | Unchanged | Done |
| Progress saving, resume, replay, stars, per-child | Done | Unchanged | Done |
| Profiles (create, edit, delete), parent gate, settings | Done, plain screens | Look redesign; illustrated avatars replace the colour-and-letter avatar | Done + Redesign + New art |
| Child profile picker | Plain list | Illustrated, in Gajju's world | Redesign + New art |
| Home | A header, a greeting card and three plain buttons | A world with Gajju, Mithu and child cards, bottom navigation | Redesign + New art + New function (navigation) |
| Learning categories, lesson list | Cards with letter tiles | Illustrated category tiles, Gajju peeking, available-lessons count | Redesign + New art |
| Lesson player (welcome, flashcards, explore, questions, completion) | Works, plain | Scene backgrounds, Mithu guiding, Gajju celebrating, illustrations for objects | Redesign + New art |
| Stars on completion | A row of ★ glyphs | Large rendered stars, confetti, character reaction | Redesign + New art + New function (animation) |
| Object lessons (fruits, vegetables, vehicles, birds, animals; 11 lessons) | Hidden: no approved artwork | **Illustrations for 43 objects** | New art |
| Audio and narration | Not built (M4) | Narrator, Gajju and Mithu voices, effects | New function, Later (M4) |
| Characters, artwork and visual experience | Not built (M5) | Gajju, Mithu, Chintu, Gauri with poses and animation; the whole visual redesign | New art + New function (M5) |
| Bottom navigation | Not built (M5) | मुख्यपान, प्रगती, पुरस्कार | New function (M5) |
| Games dashboard, games and tracing | Not built (M6) | Games over time, first three first; tracing | New function + New art (M6) |
| Rewards and achievements | Not built (M6) | Rewards screen, collectables, trophies | New function + New art (M6) |
| Child progress screen | Lesson stars exist in data | A child-facing "my progress" screen | Redesign-from-scratch + New art |
| Parent dashboard | Basic parent screen | Full dashboard (M7) | New function |
| Language packs | Marathi content; English UI strings | Same art reused for every language (section 8) | Design rule |
| Illustrated Marathi letter example words (अननस for अ) | Name text only | Optional picture per example word (49 letters) | **Decision needed**, New art, Later |

### 1.3 What the mockup gets wrong or leaves undecided (do not copy)

- **Marathi text is AI-drawn and partly wrong.** Examples: व्यंजने २ is shown with a "ड" tile and the list ड, च, छ,
  ज, which is not our grouping; स्वर १ shows अ आ इ ई while ours is अ आ इ ई उ ऊ; the grouping of numbers differs.
  The app draws all text with real fonts; **nothing in this spec changes the curriculum or groupings.**
- **Question type.** "योग्य अक्षर निवडा" (pick the matching letter from letters) is not one of our question types.
  Ours show a visual and ask for its name, or the reverse. It stays as built. If the owner wants the new type,
  it is a separate content and engine decision, not a visual one.
- **Photographic-looking child avatars** are fine as illustrations, but decision A9 forbids real photos. Avatars
  must be drawn.
- **The latest mockup's screen contents are illustrative, not curriculum.** It shows an apple card under "स्वर १"
  (an apple belongs to a fruits lesson, and fruit lessons stay hidden until approved artwork exists), a paw icon
  on "अंक २", and a letter tile ड for व्यंजने २. These are drawing slips, not requests to change content.
- **The title "गज्जूचे शिकण्याचे जग" is a placeholder name:** the app name is unconfirmed (decisions.md).
- **Character drawings are concept references only**, not the model sheets (see "Agreed character roles").
- **Text directly over a busy scene** ("हा सफरचंद आहे." on grass) has weak contrast control. In the real design,
  text sits on a calm panel or a guaranteed-clear area (section 2.6).
- **Counters like "1 / 6" and a progress bar** are fine. **Streaks and countdowns are not present in the mockup
  and stay out**, in line with the owner's rule.
- The "एकूण तारे" and "पूर्ण धडे" figures are sample numbers.

---

## 2. Visual design system (proposed)

### 2.1 Principles

1. **A world, not a form.** Every child-facing screen is a place in Gajju's world, not a white card on a colour.
2. **Calm centre, lively edges.** Learning content sits in a clear central zone; characters, plants and light live at
   the edges. The child's eye goes to the letter or picture first.
3. **Warm and soft.** Rounded shapes, soft shadows, no sharp corners, no pure black.
4. **Never punish.** A wrong answer fades; Mithu tilts his head and Gajju encourages. No red crosses, no buzzers, no
   lost stars, no countdowns, no streaks.
5. **Motion explains.** Every animation either shows what to do, confirms what happened, or celebrates. Nothing loops
   noisily while a child is trying to think.
6. **Same everywhere.** One character set, one palette, one corner radius, one shadow, one button, one set of icons.
7. **Text is live, never baked into pictures.** This is what lets other languages reuse everything (section 8).

### 2.2 Colour palette (proposed; contrast to be machine-checked before adoption)

Taken from the mockup, named for use, not for exact hex. Values are starting points.

| Token | Use | Proposed |
|---|---|---|
| `primary` | Main buttons, titles | Deep violet `#5B3FC4` (white text ≈ 7:1) |
| `primarySoft` | Selected background, chips | Lavender `#E8E2FA` |
| `sky` | Backgrounds (top) | Soft sky `#BFE3F7` to `#E8F6FD` |
| `meadow` | Backgrounds (ground), success area | Fresh green `#8CCB6B` to `#CDEBA9` |
| `cream` | Calm panels behind text | `#FFF6DC` |
| `gold` | Stars, trophies | `#FFC21A` with a darker outline `#E39B00` so it reads on cream |
| `success` | Correct answer | Green `#2E8B57` on tint `#DDF3E8`, **always with a tick icon too** |
| `ink` | Text | Deep plum `#2E2350` |
| `gajjuBlue` | Character art only | Defined by the approved model sheet |
| `warm` | Secondary buttons, highlights | Soft orange `#F58A3B` (dark text, not white) |

Rules: never rely on colour alone; no red for "wrong" (a gentle fade and a neutral outline instead); text contrast
at least 4.5:1 (3:1 for 24 sp and above); the white colour swatch in the colours lessons always gets a visible outline.

### 2.3 Typography

| Role | Proposed | Notes |
|---|---|---|
| Body, buttons, UI | **Noto Sans Devanagari** (already bundled, two weights) | Proven in M0 on a device |
| Titles and Gajju's speech | A rounded, friendly Devanagari display face, e.g. **Baloo 2** (open licence) | **Must be tested** for conjuncts (क्ष, ज्ञ, ब्रह्म) and size like the M0 spike; fall back to Noto if it fails |
| Letters and numerals in lessons | Noto Sans Devanagari heavy, very large | Already built: equal size for every single letter |
| English support | Same family where available, else a rounded Latin face | |

Sizes stay large: letters 120 to 190 dp, buttons at least 56 dp tall, body text at least 18 sp, and everything must
survive the largest system font setting. Line heights stay generous for Devanagari marks.

### 2.4 Components

| Component | Look |
|---|---|
| Primary button | Violet pill, white text, a soft inner highlight and drop shadow, a "pressed" squash; chevron where it moves forward |
| Secondary button | Cream pill with violet outline and violet text |
| Back / close | Round, 56 dp, violet icon on cream, top corner |
| Cards (lessons, profiles) | Cream, 24 dp radius, soft shadow, illustrated tile on the left |
| Choice tiles (answers) | Cream, large type; correct = green tint + tick + small pop; wrong = gentle fade only |
| Stars | Rendered gold stars with outline; empty star = soft grey-gold, never a hole |
| Progress bar | Rounded, violet fill, a small Mithu marker travelling along it (optional) |
| Bottom navigation | Three items: मुख्यपान, प्रगती, पुरस्कार, with icons and labels, a rounded cream bar; **child-safe only, no parent entry here** |
| Speech bubble | Cream, rounded with a small tail, text from the language pack |
| Icons | One drawn set in the same rounded style as the art; no emoji, no system icon set |
| Tabs/segmented controls | Only in the parent area |

### 2.5 Backgrounds and environments

A small set of **reusable scenes**, each language-neutral and text-free: meadow with a path (Home), forest edge
(lesson list), garden (flashcards), village square (questions), sky with confetti (celebrations), cosy room
(progress and rewards), parent area stays calm and plain (not part of the world). Each scene is made in three layers
(far, middle, near) so a gentle parallax can be added without extra images. Scenes are reused across screens with
different character placement, so ten or so scenes cover the whole app.

### 2.6 Legibility over art

- Learning text and answers always sit on a **cream panel** or a clear zone, never directly on foliage.
- Characters never overlap the answer tiles or the main item.
- Backgrounds are blurred slightly or toned down when a question is active.

### 2.7 Animation principles

- Purposeful: confirm, guide, celebrate. No constant looping beyond a slow idle breath/blink.
- Short: 150 to 500 ms for UI; celebrations up to 2 s, skippable by tapping.
- **Reduced motion respected**: with the system setting on, replace motion with a still pose and a fade.
- Never block input: the child can always tap Next.
- Light on low-end phones: transform and opacity only, no per-frame layout changes; limit simultaneous animated items.
- Sound is separate from motion (M4); every animation must still make sense silently.

### 2.8 Character usage rules

- One approved model sheet per character, with fixed proportions, colours and a **pose and expression library**.
  Nothing is drawn ad hoc; screens only pick from the library.
- Gajju and Mithu appear **with a job on every child screen** (table 3). Never as static decoration.
- Characters stay in the **edges and bottom corners**; never between a question and its answers.
- Characters never speak in text the language pack does not hold: speech bubbles are strings, not pictures.
- No character is ever sad or disappointed because of a mistake. Allowed responses to a wrong answer: curious,
  encouraging, "let's try again" (nodding, pointing, hint).
- Chintu and Gauri are children in the child's own world, never authority figures.

---

## 3. Character integration specification

### 3.1 Characters

Agreed identities (owner-confirmed): Gajju is a friendly blue baby elephant, the main learning companion and
face of the app; Mithu is a small blue bird, Gajju's playful companion and helper; Chintu is a human boy; Gauri
is a human girl. **Appearance, clothing, proportions, poses and expressions are not decided** and come from the
model sheets. The behaviours below are what the screens need the characters to be able to do.

| Character | Identity (agreed) | Job in the app (proposed) |
|---|---|---|
| **Gajju** | Blue baby elephant | Main learning companion, guide, face of the app. Greets, introduces lessons, celebrates, offers encouragement. Appears on Home, lesson list, lesson welcome, questions, completion, rewards |
| **Mithu** | Small blue bird, Gajju's helper | Gajju's playful companion. Flies in during activities, **gives hints**, points, cheers, reacts to answers, travels along progress |
| **Chintu** | Human boy | Appears in learning scenes and games ("Chintu goes shopping" etc.) |
| **Gauri** | Human girl | Same, for a girl character |

**Profile pictures (D3, decided by the owner):** children choose a **selectable illustrated avatar**; personal photo
uploads are not used. The avatar collection is drawn in the same style as the final character art and includes
Gajju, Mithu and other suitable illustrated options (for example Chintu, Gauri and further characters or animals as
the art process decides). The mockup's profile cards (आरव, अनया) are our test children's names, not Chintu and Gauri.
Delivered in M5; until then the existing colour-and-letter avatar stays.

### 3.2 Role of Gajju and Mithu on each screen

| Screen | Gajju | Mithu |
|---|---|---|
| Profile selection and creation | Welcomes ("नमस्कार"), waves; large, centre-left | Perches on the "new profile" card, curious |
| Home dashboard | Large, hero position, speech bubble inviting a lesson; reacts to who is selected | Flies around Gajju; lands on the active child's card |
| Learning categories | Peeks over the top of the list | Hops to the category the child last used (not a nag) |
| Lesson selection | Small, top corner, shows how many lessons are open | Marks the next suggested lesson with a sparkle |
| Lesson introduction (welcome) | Introduces the lesson topic with a gesture | Flies in with the first letter or item |
| Flashcards | Small corner, nods when the child moves on | Presents each card; points at the item |
| Explore (tap every item) | Watches, claps when all tapped | Pecks and sparkles on each tapped item |
| Practice questions | Quiet, bottom corner, listening pose | **Hint role**: after a wrong answer, tilts head and points toward the right area (never reveals instantly) |
| Review of missed items | Encouraging ("पुन्हा बघूया") | Guides back to the item |
| Lesson completion | **Celebrates** (jump, trunk spray of confetti) per star count | Loops around the stars |
| Games dashboard | Presents games like a host | Marks a new game |
| Individual games | Depends on the game: a helper or a character in the game | Hint and cheer |
| Rewards and achievements | Hands out and displays rewards | Carries the new reward in |
| Child progress | Looks at the child's progress with pride | Travels along the progress path |
| Parent dashboard and settings | **Not shown.** Calm adult area | Not shown |

Chintu and Gauri: appear inside **scenes of the learning activities** (a shopping scene for numbers and fruits, a
zoo trip for animals, a road for vehicles), in games, and as profile avatars. They never replace Gajju as guide.

### 3.3 Pose and expression requirements (minimum set; counted in section 5)

Gajju: idle (breathing, blinking), wave, point, nod, clap, jump and cheer, think, listen, proud, surprised-happy,
sleepy (optional), walk. Expressions: happy, excited, curious, encouraging, proud, surprised. Mithu: perched idle,
fly (loop), land, point (wing), cheer, tilt head (curious), peck, sparkle spin. Chintu and Gauri: idle, wave, point,
cheer, hold-object, walk, think.

### 3.4 Interaction rules

- Characters react **after** the child acts, never take control of the screen.
- A hint is requested or offered once after a wrong answer, then stays silent. No repeated nagging.
- Taps on a character give a tiny harmless reaction (giggle, wiggle) but never start something that blocks learning.
- Everything works silently until audio exists; the same reactions simply gain voices in M4.

### 3.5 How the 3D look is produced (the key technical decision, **D1**)

| Option | What it is | Cost on a low-end phone | Verdict |
|---|---|---|---|
| **A. Pre-rendered 3D art as images** (recommended) | Characters, objects and scenes are modelled and rendered once into WebP/PNG pose images and layered backgrounds; the app shows them and animates with simple transforms (scale, move, rotate, fade) | Low and predictable | **Recommended** for nearly everything |
| **B. Rigged 2D (Rive)** for a few hero moments | Gajju/Mithu idle and celebrate as Rive state machines | Moderate; Rive adds about 5.7 MB to the app (already in the build) | Use for 2 to 4 key animations only |
| **C. Lottie** | Vector animations | Moderate; best for confetti, sparkles, star bursts | Use for effects |
| **D. Real-time 3D engine** | Models drawn on the phone | High: GPU, memory, battery, install size; hard on budget phones | **Not recommended** |

Pre-rendered art keeps the premium 3D look while giving predictable memory and frame rate. The trade-off is that
each pose is an image, so the number of poses (section 5) drives install size. **Asset budgets (proposed):**
characters and scenes together under about 40 MB compressed in the base install; a single background no more than
about 300 KB; each character pose no more than about 150 KB at the largest size; everything loaded on demand per
screen and released after. These are guesses until the first real art is measured on a real phone.

---

## 4. Screen-by-screen design plan

Layout rules for **all** screens: designed for 360×640 dp up to tablets, portrait first; one clear focus; safe
areas respected; the main action is always reachable without scrolling (this is already a tested rule for the
player); characters scale and may hide on short screens before text shrinks; all text from the language pack.

Responsive behaviour (all screens): **Compact** (under 360 dp wide or under 700 dp tall): characters shrink or
move to a corner, background simplified, only one bottom button. **Regular** (phones): the layouts below.
**Large** (tablet): content width capped, centred; background fills; characters larger. **Largest text size**:
the content panel grows and scrolls, characters and backgrounds never push the main action off-screen.

### 4.1 Family and child profile selection / creation

- **Hierarchy:** Gajju greets; child cards; "नवीन प्रोफाईल" card.
- **Components:** profile card (illustrated avatar, nickname, star total), add-profile card, avatar picker, nickname field, age picker.
- **Interaction:** tap a card to play as that child; creating a profile is inside the parent gate (existing rule A12). The avatar picker shows illustrated children; picking one makes Gajju wave.
- **Art needed:** avatar set (about 8), Gajju welcome pose, meadow background, card frame.
- **Status:** logic Done; look Redesign; avatars New art.

### 4.2 Home dashboard

- **Hierarchy:** (1) Gajju and Mithu hero with a speech bubble, (2) child cards below, (3) bottom navigation.
- **Components:** hero scene, speech bubble, child cards with a "शिका" button each, new-profile card, bottom navigation. The parent entry is **not** a bottom-navigation item; it is a small gated icon in a corner.
- **Interaction:** the bubble changes with time of day and the active child's progress ("चला, आज काय शिकूया?"). Tapping a child's शिका goes to categories for that child. Gajju reacts when a different child is chosen.
- **Art needed:** Home scene (3 layers), Gajju hero poses, Mithu flight loop, speech bubble art, bottom bar, child card frames.
- **Status:** Redesign + New art + New function (navigation, M5).

### 4.3 Learning categories

- **Hierarchy:** the topic list (स्वर, व्यंजने, अंक, रंग, फळे, भाज्या, वाहने, पक्षी, प्राणी) as large illustrated tiles; a count of open lessons.
- **Interaction:** topics with no available lessons are **not shown** (existing rule); no locked tiles.
- **Art needed:** one category icon per topic (9), forest-edge background, Gajju peeking.
- **Status:** the current list groups lessons by topic; Redesign + New art.

### 4.4 Subject and lesson selection

- **Hierarchy:** lesson cards in the order of the content; each shows the lesson icon tile, title, a few items, best stars.
- **Interaction:** tap opens the lesson (resume or replay behaviour unchanged). The "next suggested" lesson is highlighted with a sparkle, **never** a lock or a nag.
- **Art needed:** lesson-tile frames, star art, Mithu sparkle marker.
- **Status:** Done + Redesign.

### 4.5 Lesson introduction

- **Hierarchy:** lesson title, Gajju introducing, the lesson's items previewed, a big "सुरू करा".
- **Art needed:** garden background, Gajju point/wave poses, Mithu fly-in.
- **Status:** Done + Redesign.

### 4.6 Flashcards and illustrated activities

- **Hierarchy:** the **item is the hero** (large letter on a rendered tile, colour swatch, or an illustration), the name beneath on a cream panel, then the Next button. Mithu presents the card.
- **Interaction:** tap the item to hear it (M4); Next advances; explore activity shows the same items, tapping makes Mithu peck and sparkle.
- **Art needed:** one illustration per object (43), a rendered tile style for letters and numerals, swatch-colour tiles, Mithu poses.
- **Status:** Done + Redesign; objects New art (also gated by availability, section 6).

### 4.7 Interactive questions and quizzes

- **Hierarchy:** prompt, answer tiles, feedback, Next. Mithu waits at the side.
- **Interaction:** wrong answer fades and Mithu gives a hint pose; correct shows green tint, tick, a small pop and a Gajju reaction.
- **Question types:** unchanged. A letter-to-letter matching type exists only in the mockup and is a separate decision (see 1.3).
- **Art needed:** answer-tile frame, tick art, Mithu hint poses, Gajju cheer pose.
- **Status:** Done + Redesign.

### 4.8 Lesson completion and celebrations

- **Hierarchy:** big stars (1 to 3), "छान!", the message, Gajju celebrating, Mithu looping, buttons "पुढचा धडा" and "पुन्हा खेळा" (a "परत जा" exit).
- **Interaction:** stars appear one by one; confetti burst (skippable); no score numbers, no streaks.
- **Art needed:** star art, confetti (Lottie), Gajju jump/cheer poses, sky background.
- **Status:** Done + Redesign.

### 4.9 Games dashboard and individual games

- **Hierarchy:** a "games meadow" with game tiles; Gajju as host. Games come in groups (first three, then seven).
- **Interaction:** each game has its own rules and is built in M7 on a game engine; no countdown pressure by default.
- **Art needed:** a tile and icon per game (10), game-specific assets, character poses in the game.
- **Status:** New function + New art. **Later (M6).** The order and the ten games are not yet decided (open decision 9).

### 4.10 Rewards and achievements

- **Hierarchy:** a cosy-room scene showing collected rewards on shelves; achievements list; the newest reward highlighted.
- **Interaction:** rewards are earned for learning milestones, never lost, never time-limited.
- **Art needed:** trophy and badge set, reward items (accessories, environments: open decision 10), shelf scene.
- **Status:** New function + New art. **Later (M6).**

### 4.11 Child progress dashboard

- **Hierarchy:** the child's avatar and total stars, completed lessons with their stars, a gentle encouraging message.
- **Interaction:** read-only; no comparison with other children, no streak, no rank.
- **Art needed:** progress-room scene, Gajju proud pose, medal art.
- **Data:** per-lesson stars already stored; totals need a small query. **New function (small).**

### 4.12 Parent dashboard and settings

- **Hierarchy:** calm, adult-focused: per-child summary, progress by topic, settings (language, data, profiles, time limits if approved).
- **Interaction:** behind the parental gate; a plain, readable adult design; no characters needed beyond small brand marks.
- **Status:** profiles/settings Done; dashboard New function (M7). The definition of "learning time" and any time limit are **unapproved** (open decision 15).

---

## 5. Asset requirements

Counts are *minimums for the first complete release* and are proposed. "Variants" multiply file counts, not design
effort.

### 5.1 Characters

| Character | Poses (distinct) | Expressions per pose family | Notes |
|---|---|---|---|
| Gajju | ~14 | 6 | Plus a hero Home pose and a "peeking" crop |
| Mithu | ~9 | 5 | Fly loop needs several frames or a rig |
| Chintu | ~8 | 4 | Plus avatar head set |
| Gauri | ~8 | 4 | Plus avatar head set |
| Avatars | A selectable set (about 8 to 12; includes Gajju and Mithu heads) | 1 | Head and shoulders, for profile cards |

Each pose delivered with a transparent background at two or three sizes. A **model sheet** (turnaround, expressions,
colour chart, proportions) per character must be approved first (open decision 4).

### 5.2 Backgrounds (language-neutral, no text)

About 10 scenes (section 2.5), each in 3 layers plus a phone-compact crop. Total about 30 images.

### 5.3 Learning-object illustrations (content `assets.json`, already specified)

**43 objects**: fruits 7, vegetables 8, vehicles 8, birds 8, animals 12. These unlock 11 lessons. Style sheet needed:
same lighting, outline, palette and angle as the characters.

**Not yet decided (D4):** pictures for the 49 letter example words (अ for अननस, क for कमळ and so on). They would make
letter lessons far richer and match the mockup's "illustrated learning" spirit. They are new content design, not
needed to unlock anything today.

### 5.4 Reusable interface art

Button frames and pressed states, card frames, answer tile frames (idle, correct, faded), star (filled and empty),
tick, trophy and badge shapes, speech bubble, bottom navigation icons (3), category icons (9), game icons (10),
back/close, settings gear, avatar frames, confetti and sparkle effects (Lottie).

### 5.5 Game assets

Not specified until the first three games are chosen (M6). Expect per game: a background, 5 to 15 objects, and
character poses.

### 5.6 Audio (M4, listed for completeness)

Narrator and Gajju voices per language, Mithu chirps and effects, a manifest saying whether each clip is recorded
or a stand-in. Voice casting is an open decision (6).

### 5.7 Who produces what

All of this must be **created, commissioned or generated, then approved by the owner** before it is marked
approved in the content or the registry. AI-generated pictures may be used as *concept references* (as the mockup
is) but each production asset needs: an owner-approved file, a recorded source/credit (the content already has a
`credit` field), and a right to use it commercially.

---

## 6. Rules that continue to hold

- **No unapproved artwork in production.** Placeholder tiles stay the fallback and a lesson that needs a missing
  illustration stays **hidden**, not locked, not read-and-pick.
- **Content is not changed to imitate the mockup:** groupings, ids, question types and flow stay as built.
- **No ads in lessons; no streaks or countdowns; simple navigation; parent-protected settings; offline-first;
  multiple children; Marathi first with English support.**
- **No emoji** anywhere in the interface or content.
- **Free of personal data in art:** avatars are drawn, never photos (A9).

---

## 7. Implementation roadmap

### 7.1 What can be reused as it is

`src/domain/` (engine, flow, availability, attempts), `src/data/` (content installer, content store, repositories,
store, runner), `src/content/`, `src/features/lessons/useLessonPlayer.ts` and the structure of the step components,
`PlayerLayout`'s fixed-footer rule, `ItemVisual` (already takes an artwork prop), `Stars` (glyph to be replaced by
art), `Avatar` (to be replaced by an illustrated avatar), `AppText`, i18n, profiles and parent area logic, the
parental gate.

### 7.2 What needs redesign (same logic, new look)

`Screen` (becomes a scene container), `Button`, `Card`, `Stars`, `ItemVisual` tiles, `PlayerLayout` styling, the
five lesson step views, `LessonListScreen`, the child shell and profile picker, the parent screens' styling.

### 7.3 What must be replaced or added

The home screen, bottom navigation, character component and its renderer, scene/background component, speech bubble,
reward and progress screens, game screens, audio layer, the artwork registry (C4).

### 7.4 Dependencies between art and code

| Code work | Needs first |
|---|---|
| Design system in code (tokens, fonts, component skins) | Approved palette, fonts (D2), final button/card style |
| Artwork registry (C4) | Nothing; tested with a fake asset |
| Character component | Approved model sheets, then poses (M5) |
| Home, lesson screens, completion | Scenes, characters, stars art |
| Object lessons visible | The 43 illustrations approved and registered |
| Avatars | Avatar set (D3) |
| Games | Game list (open decision 9), game art |
| Rewards | Reward items (open decision 10) |
| Audio | Voice casting, scripts (open decision 6) |

### 7.5 Suggested order (builds on the existing roadmap; each step needs its own approval)

1. **C4 (technical hardening and Milestone 3 close-out):** artwork registry, accessibility, performance,
   edge cases, legacy-code removal, close-out report. **None of the visual redesign is in C4.** See
   `docs/MILESTONE_3_C4_PLAN.md`.
2. **Art track, in parallel with code and starting now (D5):** character model sheets for Gajju, Mithu, Chintu and
   Gauri; style guide; palette and typography approved; first scene and first 8 object illustrations as a **style
   test** shown on a real phone (this also measures install size, memory and speed, and answers D1).
3. **M4 Audio and narration.**
4. **M5 Characters, artwork and visual experience.** The whole visual redesign lives here. Suggested order inside
   M5, so screens are not redesigned twice: (a) design tokens, fonts and component skins, a scene container and the
   character component interface, using placeholders (needs no new artwork); (b) characters and animation;
   (c) Home with child cards and bottom navigation; (d) learning categories, lesson list, lesson player and
   completion; (e) the child progress screen; (f) applying the approved object illustrations.
5. **M6 Games, tracing and rewards.**
6. **M7 Parent dashboard and monetization.** Monetization is unapproved and deferred; nothing about it is
   designed here.
7. **M8 QA, performance and privacy**, then **M9 Beta and public launch.**

**Placed by the owner, not separate milestones:** additional language packs are post-launch expansion; Marathi
curriculum breadth grows alongside M4 to M6; parent-facing download management is M7; offline delivery,
installation, recovery and reliability validation are M8. They must not delay the core app
(resolved: see section 11); no M10 is introduced.

Language packs, whenever scheduled, reuse every character, scene and layout; only text, voices and optionally
illustrations with embedded script change.

### 7.6 Test and performance plan for the visual work

Frame rate and memory on a real mid- or low-end phone for each new screen; install size tracked per asset batch;
text at the largest font size; contrast checks automated; screen-reader order; reduced-motion; screenshot review
against this document. A **low-end Android phone** is not currently available (M0 report): borrowing one before M5
is recommended.

---

## 8. Reuse by future language packs

- Characters, scenes, icons and effects contain **no text**, so every language reuses them.
- Speech bubbles, titles, buttons and messages come from the language pack; text size and layout allow longer
  languages (Hindi, English) and other scripts.
- Object illustrations are language-neutral; the name shown comes from the language content.
- Voices (narrator, Gajju, Mithu) are per language and arrive as audio packs (M4; how further packs are delivered is not assigned to a milestone yet).
- Letter example words and any picture for them are per language; scripts needing a different font are loaded per pack.

---

## 9. Decisions needed from the owner

| # | Decision | Recommendation |
|---|---|---|
| D1 | How the 3D look is produced | Pre-rendered 3D art with transform animation, Rive for 2 to 4 hero moments, Lottie for effects; no real-time 3D |
| D2 | Display font for titles | Test Baloo 2 (or similar) on a device; fall back to Noto Sans Devanagari |
| D3 | Profile pictures | **Decided:** selectable illustrated avatars, no photos, in the final character-art style, including Gajju, Mithu and others |
| D4 | Pictures for the 49 letter example words | Yes, as a later content item; not needed to unlock anything now |
| D5 | Who creates the art, and when | An illustrator or 3D artist briefed from this document; start with the model sheets and a style test |
| D6 | App name and the Home title | The mockup's "गज्जूचे शिकण्याचे जग" is a placeholder; the name is still unconfirmed |
| D7 | (withdrawn) A separate "visual foundation" milestone | Not needed: the foundation is step (a) inside M5 |
| D8 | Install-size and memory budgets | Agree after the first style test is measured on a real phone |

---

## 10. Not decided and not in this document

Final character designs and model sheets; final colours (hex values above are proposals); game list and order;
reward items; voice casting; app name; the new "match the letter" question type (if wanted); parent time limits;
exact asset budgets; whether iOS can be tested (no Mac or Apple account known).

---

## 11. Resolved owner decisions and remaining items

Resolved after review (also in `docs/decisions.md`, A23 to A30):

- **Roadmap:** M0 to M9 as at the top of this document and in `IMPLEMENTATION_PLAN.md` and `HANDOFF.md`. Additional
  language packs are post-launch expansion; Marathi curriculum breadth grows alongside M4 to M6; parent-facing download
  management is M7 and offline delivery, installation, recovery and reliability validation are M8. None of these may
  delay the core app.
- **Child profiles (D3):** selectable illustrated avatars, never photo uploads. The collection matches the final
  character-art style and includes Gajju, Mithu and other suitable illustrated options. Delivered in M5.
- **Mockup:** the latest 3D mockup is kept as `docs/visual-reference/latest-3d-mockup-concept.png`, labelled as a
  concept reference, not final artwork and not a pixel-perfect specification. The first mockup is superseded.
- **Scope:** this document is the official visual direction. Model sheets, artwork production and visual
  implementation belong to M5 and are **not** started in C4.

Remaining: the other decisions in section 9 (D1, D2, D4 to D6, D8) and the content of the model sheets.
