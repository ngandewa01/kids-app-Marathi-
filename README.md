# Kids Learning App (multi-language, multi-region)

One codebase builds a separate installable app for each language and region.
Every app has the **same content** (letters, numbers, colors, fruits, animals,
and the same quiz), and only the **language and text** change.

Current apps:

| App id    | Language        | Region  | Build output       |
|-----------|-----------------|---------|--------------------|
| `marathi` | Marathi (`mr-IN`) | IN-MH | `dist/marathi/`    |
| `english` | English (`en-IN`) | IN    | `dist/english/`    |

## How it fits together

```
apps.json              which apps to build (id, language, region, theme colors)
content/items.json     shared content: categories and item ids (no text)
locales/<lang>.json    all text for one language: UI strings, category titles, item names
src/                   shared app code (HTML template, app.js, styles.css); identical for every language
scripts/build.js       validates everything, then writes dist/<app-id>/
scripts/lib.js         validation and build helpers
test/lib.test.js       tests for validation and build output
```

Content is keyed by item id (for example `animal-dog`). Each locale provides the
name for those ids. Where a word needs a picture, the emoji is shared. Alphabet
items are the exception: the letter and its example word change with the
language, so the Marathi locale supplies its own `emoji` and `symbol` for them.

## Commands

```sh
npm run build   # validate and build every app into dist/
npm test        # run tests
npm run check   # build + test
npm run serve   # serve dist/ on http://localhost:8080 (needs network for npx)
```

Build output is static files, so each app can be hosted on any static host, or
opened directly in a browser: `dist/marathi/index.html`.

## Adding a new language or region

1. **Create the locale file** `locales/<tag>.json`, for example `locales/hi-IN.json`
   for Hindi. Copy `locales/en-IN.json` as a starting point. It needs:
   - `ui`: every key listed in `REQUIRED_UI` in `scripts/lib.js`
   - `categories`: a title for each category in `content/items.json`
   - `items`: a `name` for each item id. Add `symbol` and/or `emoji` where needed.
2. **Register the app** by adding an entry to `apps.json`:
   ```json
   { "id": "hindi", "locale": "hi-IN", "region": "IN", "themeColor": "#ff9800", "backgroundColor": "#fff3e0" }
   ```
3. Run `npm run check`. The build stops with a clear list of any missing or
   misspelled keys, so incomplete translations cannot ship.

To add content (for example, a new fruit), add the item to `content/items.json`,
then add its `name` to **every** locale file. The build fails until all languages
have it.

## Notes

- The text-to-speech "Listen" button asks the device for a voice in the app's
  language (`lang` in `config.js`). If the device has no voice for that language,
  the button does nothing and the app still works.
- Each app gets its own name, icon, theme color, and `lang` attribute, so it can
  be installed on a phone home screen as a separate app.
- Marathi text should be reviewed by a native speaker with early-childhood
  teaching experience before release.
