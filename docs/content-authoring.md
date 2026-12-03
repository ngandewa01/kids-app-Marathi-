# Authoring content and building the content database

Learning content is **data**, written as JSON in `content-src/` and compiled into a read-only
SQLite file the app bundles (`assets/content/content.<language>.db`). Changing lessons, groupings
or lesson flows never needs a code change. This page is for whoever edits that data.

## Where things are

```
content-src/
  shared/flows.json        lesson-flow templates (the eight steps). Not language-specific.
  mr-IN/                   one folder per language pack
    pack.json              language and review status
    categories.json        topics (swar, vyanjan, numbers, colors, fruits ...)
    items.json             the things a child learns, with their visual
    lessons.json           groups of items, and which flow each lesson uses
    assets.json            artwork the items need, and whether it is approved
    assets/                the approved image files (empty until art is approved)
assets/content/content.mr-IN.db   GENERATED. Committed. Never edit by hand.
```

## Rules the build enforces

A mistake fails `npm run content:build` and CI, with every problem listed.

- **Ids are stable.** Lower-case letters, digits, `_`, `-` and `.` segments: `swar.a`, `fruits.mango`,
  `numbers.1`, lesson `swar-01`. Once used, an id is never changed or reused, because saved progress
  refers to it. Order is the order in the file; there are no position numbers to maintain.
  (Lesson ids such as `swar-01` are opaque names, not positions: reordering lessons is just moving
  them in the file.)
- **Step keys are stable too** (`guided_practice`). Saved progress records the step by key.
- **No emoji, anywhere.** Learning content and the interface use designed visuals.
- **Devanagari must be writable** (no vowel sign after nothing, and so on).
- **A lesson has 3 to 6 items, all from its own category**, and every item is in a lesson.
- **A child must be able to tell answers apart:** names, symbols and colours are unique within a category.
- **Each category must have at least as many items as a question has answers** (3).
- **Artwork:** `approved` needs a file in `content-src/<language>/assets/`; `missing` has none.

## Items and what a child sees

Every item has a `visual`:

| kind | Used for | Example |
|---|---|---|
| `symbol` | letters and numerals, shown on a designed tile | `{ "kind": "symbol", "text": "अ" }` |
| `swatch` | colours, shown as a solid colour | `{ "kind": "swatch", "hex": "#D32F2F" }` (capitals, `#RRGGBB`) |
| `illustration` | objects: fruits, animals, vehicles ... | `{ "kind": "illustration", "assetId": "img.fruits.mango" }` |

For a letter, `name` is its example word (`कमळ` for `क`), shown as text.

### Lessons that need artwork are unavailable until it is approved

A lesson is available only if every item has a real visual. Letters, numerals and colours always do.
An object lesson is **unavailable** until the artwork for all of its items is approved. There is
deliberately no "read the word instead" fallback, because reading a name is not recognising a
picture. To open such a lesson, do all three steps (the build fails if one is missing):

1. put the images in `content-src/<language>/assets/`;
2. set each asset to `"status": "approved"` with its `"file"` in `assets.json`;
3. add one line per image to the **artwork registry**, `src/ui/artwork/registry.ts`, between its two marker comments:
   `'img.fruits.apple': require('../../../content-src/mr-IN/assets/apple.webp'),` (the path of the same file).

Then run `npm run content:build`. The registry is the only code touched. `content:build` and `content:check` (so CI)
fail when an approved asset is not registered, when a registry line points at a different file than the content
names or at a file that does not exist, or when a registry line names an asset no content pack approves.
**Only owner-approved artwork may be added.**
The build prints how many lessons are unavailable and how many illustrations are missing.

## Lessons and flows

`lessons.json` groups items. The grouping is **placeholder curriculum data**, not a finalized Marathi curriculum:
change it freely. (The consonants currently follow the rows of the printed alphabet chart; other topics are about five
per lesson.) Changing which items a lesson holds changes that lesson's hash, so a child's interrupted attempt at it
restarts from step 1; best stars are kept.

`shared/flows.json` defines the steps a lesson goes through. A step has a unique `key`, a `type`,
and optionally:

- `minItems`: the step is left out of lessons with fewer items (decided when the lesson starts);
- `runIf`: `always` or `has_mistakes` (decided while it runs; review uses `has_mistakes`).

The first step must be `welcome` and the last `completion`, with no conditions on either.
Step types and what they run: `welcome`, `present` (flashcards; `show` is `visual` or
`visual_name`), `explore` (tap every item), `practice` and `review` (multiple choice; `direction`
is `visual_to_name`, `name_to_visual` or `mixed`; `choices` is 2 to 4), `completion`.

## Review status

`pack.json` records what a person has and has not checked:

```json
"review": { "romanisedIds": "unreviewed", "lessonTitles": "unreviewed", "swatchColours": "proposed" }
```

The romanised ids (`vyanjan.tta`) and the lesson titles were written by the engineer and are
**unreviewed** until a native speaker checks them. Change the status only when that has happened.
`goalText` on a lesson is optional and empty: an educator writes it.

## Building

```bash
npm run content:build            # builds every language
npm run content:build -- mr-IN   # one language
npm run content:check            # fails if the committed database is out of date (CI runs this)
```

Commit the regenerated `assets/content/content.<language>.db` with your source change. The check
compares a sorted dump of every table, not the raw file, because SQLite's file header changes
between Node releases. Building the same source twice in one environment gives an identical file.

## Adding a language

1. Create `content-src/<tag>/` with the five JSON files (copy `mr-IN` as a start).
2. `npm run content:build`, and commit `assets/content/content.<tag>.db`.
3. Add one line to `CONTENT_PACKS` in `src/data/content/packs.ts` (a literal `require`, which Metro needs).
4. Set `hasContent: true` for the language in `src/content/packs.ts`.

Each language is its own database, so languages do not affect each other.
