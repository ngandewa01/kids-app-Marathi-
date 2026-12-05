import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest } from '../../scripts/audio/manifest';
import {
  CORRECT_VARIANTS,
  FINISH_KEYS,
  RETRY_VARIANTS,
  clipIds,
  type PromptKey,
} from '../../src/features/lessons/lessonClips';

/**
 * A3.3 (decision A96): the pilot script sheet and the review log. Documentation only: every clip is DRAFT / UNAPPROVED,
 * nothing is copied into the manifest, and the sheet, the manifest and the lesson mapping name the same 28 clips.
 */
const ROOT = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const sheet = read('docs/audio-pilot-script-sheet.md');
const log = read('docs/audio-pilot-review-log.md');
const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;
const L = 'mr-IN';

const ITEM_WORDS = [
  'numbers.1',
  'numbers.2',
  'numbers.3',
  'numbers.4',
  'numbers.5',
  'colors.red',
  'colors.blue',
  'colors.green',
  'colors.yellow',
  'colors.orange',
];
const PROMPTS: PromptKey[] = [
  'welcome',
  'explore',
  'pick-name',
  'pick-picture-suffix',
  'review',
  'try-again',
];
const MAPPING_IDS = [
  ...ITEM_WORDS.map((k) => clipIds.word(L, k)),
  ...['numbers-01', 'colors-01'].map((k) => clipIds.title(L, k)),
  ...PROMPTS.map((k) => clipIds.prompt(L, k)),
  ...[
    ...CORRECT_VARIANTS.map((v) => `correct.${v}`),
    ...RETRY_VARIANTS.map((v) => `retry.${v}`),
    ...Object.values(FINISH_KEYS),
  ].map((k) => clipIds.reaction(L, k as never)),
];

type Row = { id: string; cells: string[] };
const tableRows = (text: string): Row[] =>
  text
    .split('\n')
    .filter((line) => /^\| `mr-IN\./.test(line))
    .map((line) => {
      const cells = line
        .replace(/^\|/, '')
        .replace(/\|\s*$/, '')
        .split('|')
        .map((c) => c.trim());
      return { id: cells[0].replace(/`/g, ''), cells };
    });
const sheetRows = tableRows(sheet);
const logRows = tableRows(log);
const gajjuRows = sheetRows.filter((r) => r.id.startsWith(`${L}.gajju.`));

describe('A3.3: the pilot script sheet reconciles with the manifest and the lesson mapping', () => {
  it('lists exactly 28 distinct clips', () => {
    expect(sheetRows).toHaveLength(28);
    expect(new Set(sheetRows.map((r) => r.id)).size).toBe(28);
  });

  it('they are exactly the lesson mapping ids and exactly the manifest assets required in the pilot', () => {
    const ids = sheetRows.map((r) => r.id).sort();
    expect(ids).toEqual([...MAPPING_IDS].sort());
    const required = manifest.assets
      .filter((a) => a.requiredIn.includes('pilot'))
      .map((a) => a.id)
      .sort();
    expect(ids).toEqual(required);
  });

  it('pick-answer and the comparison sentences are not clips of the pilot', () => {
    expect(sheetRows.map((r) => r.id)).not.toContain(`${L}.narrator.prompt.pick-answer`);
    expect(manifest.assets.map((a) => a.id).filter((id) => /comparison/.test(id))).toEqual([]);
    expect(manifest.assets).toHaveLength(153);
    expect(sheet).toMatch(/comparison-only\.sentence\.red/);
    expect(sheet).toMatch(/comparison-only\.sentence\.three/);
    expect(sheet).toMatch(/do not count/i);
  });

  it('has no clip split into groups other than 6 prompts, 2 titles, 10 words, 10 Gajju lines', () => {
    const count = (re: RegExp) => sheetRows.filter((r) => re.test(r.id)).length;
    expect([count(/\.prompt\./), count(/\.title\./), count(/\.word\./), count(/\.reaction\./)]).toEqual([
      6, 2, 10, 10,
    ]);
  });
});

describe('A3.3: every clip is DRAFT / UNAPPROVED and complete', () => {
  it('every row has all nine fields filled, and says DRAFT / UNAPPROVED in its status', () => {
    for (const row of sheetRows) {
      expect(row.cells).toHaveLength(9);
      row.cells.forEach((cell, i) => expect([row.id, i, cell.length > 0]).toEqual([row.id, i, true]));
      expect(row.cells[1]).toMatch(/DRAFT \/ UNAPPROVED/);
    }
  });

  it('every Marathi draft contains Devanagari and every gloss is Latin text (the gloss is not Marathi)', () => {
    for (const row of sheetRows) {
      expect(row.cells[4]).toMatch(/[ऀ-ॿ]/);
      expect(row.cells[5]).toMatch(/[A-Za-z]/);
      expect(row.cells[5]).not.toMatch(/[ऀ-ॿ]/);
    }
  });

  it('every clip names its recording type, and only pick-picture-suffix is a contextual fragment', () => {
    for (const row of sheetRows) expect(row.cells[7]).toMatch(/standalone|contextual/i);
    const contextual = sheetRows.filter((r) => /^CONTEXTUAL/.test(r.cells[7])).map((r) => r.id);
    expect(contextual).toEqual([`${L}.narrator.prompt.pick-picture-suffix`]);
  });

  it('the banner is prominent, the glosses are labelled non-authoritative, nothing is called approved', () => {
    expect(sheet.split('\n').slice(0, 4).join('\n')).toMatch(/DRAFT \/ UNAPPROVED/);
    expect(sheet).toMatch(/not approved translations/i);
    expect(sheet).toMatch(/NOT authoritative/);
    expect(sheet).toMatch(/Recording is not authorised/);
    expect(sheet).not.toMatch(/\*\*approved\*\*|status: approved/i);
    expect(log.split('\n').slice(0, 4).join('\n')).toMatch(/DRAFT \/ UNAPPROVED/);
  });

  it("documents finish.three-stars: the spoken line versus the app's two on-screen texts, reviewed in context", () => {
    expect(sheet).toMatch(/4\.1/);
    expect(sheet).toMatch(/completeTitle/);
    expect(sheet).toMatch(/completeMessage/);
    expect(sheet).toMatch(/complete intended spoken sentence in context/);
    const row = sheetRows.find((r) => r.id === `${L}.gajju.reaction.finish.three-stars`)!;
    expect(row.cells[3]).toMatch(/4\.1/);
  });
});

describe('A3.3: Gajju lines contain no item-word teaching content', () => {
  const marathiWords = sheetRows
    .filter((r) => /\.word\./.test(r.id))
    .map((r) => r.cells[4].replace(/\s+/g, ''));

  it('found the ten item words and ten Gajju lines', () => {
    expect(marathiWords).toHaveLength(10);
    expect(gajjuRows).toHaveLength(10);
  });

  it('no Gajju draft contains an item word as a whole word, a substring, or any numeral', () => {
    for (const row of gajjuRows) {
      const text = row.cells[4];
      const tokens = text.split(/[^ऀ-ॿ]+/).filter(Boolean);
      for (const word of marathiWords) {
        expect([row.id, word, tokens.includes(word)]).toEqual([row.id, word, false]);
        expect([row.id, word, text.includes(word)]).toEqual([row.id, word, false]);
      }
      expect(text).not.toMatch(/[0-9०-९]/);
    }
  });

  it('Gajju rows come from the Gajju voice only, and no narrator row is a reaction', () => {
    for (const row of sheetRows) {
      expect(row.id.startsWith(`${L}.gajju.reaction.`)).toBe(/\.reaction\./.test(row.id));
      if (/\.reaction\./.test(row.id)) expect(row.id).toContain('.gajju.');
    }
  });

  it('the check itself works: a Gajju line containing an item word would be caught', () => {
    const fake = 'शाबास! तू चार छान केलेस!';
    const tokens = fake.split(/[^ऀ-ॿ]+/).filter(Boolean);
    expect(marathiWords.some((w) => tokens.includes(w))).toBe(true);
  });
});

describe('A3.3: the review log', () => {
  it('has the same 28 clips as the sheet, every one Not reviewed by all three roles', () => {
    expect(logRows.map((r) => r.id).sort()).toEqual(sheetRows.map((r) => r.id).sort());
    for (const row of logRows) {
      expect(row.cells).toHaveLength(6);
      expect(row.cells.slice(3)).toEqual(['Not reviewed', 'Not reviewed', 'Not reviewed']);
    }
  });

  it('names the three roles in the approval order and keeps sign-off fields empty', () => {
    const header = log
      .split('\n')
      .find((l) => /Qualified Marathi Educator \| Native Marathi Speaker \| Owner/.test(l))!;
    expect(header).toBeDefined();
    for (const role of ['Qualified Marathi Educator', 'Native Marathi Speaker', 'Owner'])
      expect(log).toContain(role);
    const whole = log
      .split('\n')
      .filter((l) => /^\| (Qualified Marathi Educator|Native Marathi Speaker|Owner) \|/.test(l));
    expect(whole).toHaveLength(3);
    for (const line of whole)
      expect(
        line
          .replace(/\|/g, '')
          .replace(/Qualified Marathi Educator|Native Marathi Speaker|Owner/, '')
          .trim(),
      ).toBe('');
  });

  it('states the order and the reset rule in both documents', () => {
    for (const doc of [sheet, log]) {
      expect(doc).toMatch(/educator/i);
      expect(doc).toMatch(/reset/i);
    }
    expect(sheet).toMatch(/any change to a clip's wording after a review stage resets every later approval/);
  });

  it('records roles only: no email address, phone number or link to a person', () => {
    for (const doc of [sheet, log]) {
      expect(doc).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
      expect(doc).not.toMatch(/\b(?:\+\d{1,3}[ -]?)?\d{5}[ -]?\d{5}\b/);
    }
  });
});

describe('A3.3: nothing leaks into the manifest', () => {
  it('no manifest asset is approved, has a transcript or a file, and no draft wording is in the manifest', () => {
    const manifestText = read('audio-src/mr-IN/manifest.json');
    for (const asset of manifest.assets) {
      if (asset.category === 'prompt' || asset.category === 'reaction') expect(asset.transcript).toBeNull();
      expect(asset.currentRevision).toBeNull();
      expect(asset.revisions.every((r) => r.status === 'planned' && r.file === null)).toBe(true);
    }
    for (const row of sheetRows.filter((r) => !/\.word\.|\.title\./.test(r.id)))
      expect(manifestText).not.toContain(row.cells[4]);
  });
});
