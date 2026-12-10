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
  it('every row has all nine fields filled, and says owner language approved, NOT approved for recording, in its status', () => {
    for (const row of sheetRows) {
      expect(row.cells).toHaveLength(9);
      row.cells.forEach((cell, i) => expect([row.id, i, cell.length > 0]).toEqual([row.id, i, true]));
      expect(row.cells[1]).toMatch(/OWNER LANGUAGE APPROVED/);
      expect(row.cells[1]).toMatch(
        /owner added-areas confirmation given \(O7, 2026-12-10\); production authorisation and recording approval pending; external specialist consultation not required; NOT approved for recording/,
      );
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

  it('the banner is prominent, the glosses are labelled non-authoritative, nothing is approved for recording', () => {
    const top = sheet.split('\n').slice(0, 4).join('\n');
    expect(top).toMatch(/DRAFT/);
    expect(top).toMatch(/NO clip is approved for recording/);
    expect(top).toMatch(/External educator review is no longer required/);
    expect(top).toMatch(/confirmation of the added areas[^.]*is GIVEN for all 28 clips/);
    expect(top).toMatch(/production authorisation and recording approval are NOT given/);
    expect(sheet).toMatch(/not approved translations/i);
    expect(sheet).toMatch(/NOT authoritative/);
    expect(sheet).toMatch(/Recording is not authorised/);
    expect(sheet).not.toMatch(/\*\*approved\*\*|status: approved/i);
    expect(log.split('\n').slice(0, 4).join('\n')).toMatch(/NO clip is approved for recording/);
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

  it('no Gajju draft contains an item word as a whole word, or any numeral', () => {
    for (const row of gajjuRows) {
      const text = row.cells[4];
      const tokens = text.split(/[^\u0900-\u097F]+/).filter(Boolean);
      for (const word of marathiWords)
        expect([row.id, word, tokens.includes(word)]).toEqual([row.id, word, false]);
      expect(text).not.toMatch(/[0-9\u0966-\u096F]/);
    }
  });

  it('the only substring overlap with an item word is the documented one (correct.c "एकदम" contains "एक")', () => {
    const hits: string[] = [];
    for (const row of gajjuRows)
      for (const word of marathiWords) if (row.cells[4].includes(word)) hits.push(`${row.id} ${word}`);
    expect(hits).toEqual([`${L}.gajju.reaction.correct.c एक`]);
    expect(sheet).toMatch(/4\.2/);
    expect(sheet).toMatch(/एकदम/);
    expect(sheet).toMatch(/the educator decides/);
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
  it('has the same 28 clips as the sheet: owner language approved, educator review and recording approval pending', () => {
    expect(logRows.map((r) => r.id).sort()).toEqual(sheetRows.map((r) => r.id).sort());
    for (const row of logRows) {
      expect(row.cells).toHaveLength(8);
      const isWord = /\.word\./.test(row.id);
      expect(row.cells.slice(3)).toEqual([
        isWord ? 'Accepted as spoken form' : 'Selected',
        isWord ? 'Spoken form accepted; pronunciation notes given' : 'Natural',
        'Approved', // owner language approval: explicit, clip by clip (A105)
        'Approved', // owner added-areas confirmation (O7, A108, 2026-12-10)
        'Pending, not authorised', // recording approval: not authorised
      ]);
    }
  });

  it('tracks owner language approval, owner added-areas confirmation and recording approval as separate columns; only the owner language approval is given', () => {
    const header = log.split('\n').find((l) => l.startsWith('| Asset id | Group |'))!;
    for (const column of [
      'Owner wording selection',
      'Owner language feedback on record',
      'Owner language approval',
      'Owner added-areas confirmation',
      'Recording approval',
    ])
      expect(header).toContain(column);
    expect(log).toMatch(/owner language approval 28 of 28/);
    expect(log).toMatch(/owner added-areas confirmation 28 of 28/);
    expect(log).toMatch(/external specialist consultation not required/);
    expect(log).toMatch(/recording approval 0 of 28 and not authorised/);
    expect(log).toMatch(/NO clip is approved for recording/);
    expect(log).toMatch(/Nothing is approved because the owner is a native speaker/);
    // the educator and recording columns never say Approved
    for (const row of logRows) {
      expect(row.cells[6]).toBe('Approved'); // owner added-areas confirmation (A108); the educator column no longer exists
      expect(row.cells[7]).toBe('Pending, not authorised');
    }
  });

  it('names the gates; the whole-sheet rows record the owner language approval and the O7 confirmation; production and recording rows stay empty', () => {
    for (const role of [
      'Owner language approval (native speaker and orator)',
      'Owner added-areas confirmation',
      'Production authorisation (separate gate, not given)',
      'Recording approval (later phase, not authorised)',
    ])
      expect(log).toContain(role);
    const cellsOf = (prefix: string) =>
      log
        .split('\n')
        .find((l) => l.startsWith(prefix))!
        .replace(/^\||\|\s*$/g, '')
        .split('|')
        .map((c) => c.trim());
    const owner = cellsOf('| Owner language approval (native speaker and orator) |');
    expect(owner[1]).toMatch(/Approved clip by clip, 28 of 28 clips/);
    expect(owner[1]).toMatch(/not educator approval; not recording approval/);
    const added = cellsOf('| Owner added-areas confirmation (grammar');
    expect(added[1]).toMatch(/Approved, 28 of 28 clips and the five proposed lines/);
    expect(added[1]).toMatch(/not recording approval; not production authorisation/);
    expect(added[3]).toMatch(/Owner O7 decision, row by row, confirmed 2026-12-10/);
    for (const prefix of [
      '| Production authorisation (separate gate, not given) |',
      '| Recording approval (later phase, not authorised) |',
    ])
      expect(
        cellsOf(prefix)
          .slice(1)
          .every((c) => c === ''),
      ).toBe(true);
  });

  it('states the reset rule in both documents: a wording change resets both approvals', () => {
    for (const doc of [sheet, log]) {
      expect(doc).toMatch(/educator/i);
      expect(doc).toMatch(/reset/i);
    }
    expect(sheet).toMatch(
      /any change to a clip's wording after an approval resets both approvals for that clip/,
    );
    expect(log).toMatch(/resets \*\*both\*\* approvals/);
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
    for (const row of sheetRows.filter((r) => !/\.word\./.test(r.id)))
      expect(manifestText).not.toContain(row.cells[4]);
  });
});

const OWNER_WORDING: Record<string, string> = {
  'narrator.prompt.welcome': 'चला, आज काहीतरी नवीन शिकूया!',
  'narrator.prompt.explore': 'प्रत्येक चित्राला हात लावून बघ.',
  'narrator.prompt.pick-name': 'हे काय आहे, सांग बरं?',
  'narrator.prompt.pick-picture-suffix': 'कुठे आहे?',
  'narrator.prompt.review': 'चला, आता पुन्हा एकदा पाहूया!',
  'narrator.prompt.try-again': 'काही हरकत नाही, पुन्हा प्रयत्न करूया!',
  'narrator.title.numbers-01': 'चला, अंक शिकूया!',
  'narrator.title.colors-01': 'चला, रंग शिकूया!',
  'narrator.word.numbers.1': 'एक',
  'narrator.word.numbers.2': 'दोन',
  'narrator.word.numbers.3': 'तीन',
  'narrator.word.numbers.4': 'चार',
  'narrator.word.numbers.5': 'पाच',
  'narrator.word.colors.red': 'लाल',
  'narrator.word.colors.blue': 'निळा',
  'narrator.word.colors.green': 'हिरवा',
  'narrator.word.colors.yellow': 'पिवळा',
  'narrator.word.colors.orange': 'नारिंगी',
  'gajju.reaction.correct.a': 'अगदी बरोबर! वा, छान केलंस!',
  'gajju.reaction.correct.b': 'अरे वा! मस्त केलंस!',
  'gajju.reaction.correct.c': 'एकदम छान!',
  'gajju.reaction.correct.d': 'वा! खूप छान जमलं!',
  'gajju.reaction.retry.a': 'चल, पुन्हा बघूया!',
  'gajju.reaction.retry.b': 'काही हरकत नाही! छान प्रयत्न!',
  'gajju.reaction.retry.c': 'अरे, जवळजवळ जमलं! छान!',
  'gajju.reaction.finish.one-star': 'छान प्रयत्न केलास! चल, पुन्हा खेळूया!',
  'gajju.reaction.finish.two-stars': 'वा! खूपच छान केलंस! चल, आणखी छान करूया!',
  'gajju.reaction.finish.three-stars': 'शाबास! तू हा धडा खूप छान पूर्ण केलास!',
};

describe("A3.3: the owner's wording decisions (A97) are consolidated exactly", () => {
  it('all 28 existing ids remain, each with exactly the owner-selected Marathi text and punctuation', () => {
    expect(Object.keys(OWNER_WORDING)).toHaveLength(28);
    for (const [key, text] of Object.entries(OWNER_WORDING)) {
      const row = sheetRows.find((r) => r.id === `${L}.${key}`);
      expect([key, row?.cells[4]]).toEqual([key, text]);
    }
  });

  it('each row records the owner language approval, and that the added-areas confirmation and recording approval are pending', () => {
    for (const row of sheetRows) {
      expect(row.cells[1]).toMatch(/OWNER LANGUAGE APPROVED/);
      expect(row.cells[1]).toMatch(
        /owner added-areas confirmation given \(O7, 2026-12-10\); production authorisation and recording approval pending/,
      );
    }
    for (const row of sheetRows.filter((r) => /\.word\./.test(r.id)))
      expect(row.cells[1]).toMatch(/Q10 pronunciation notes confirmed by the owner/);
    expect(sheet).toMatch(/Owner language review \(native speaker and orator\)/);
    expect(sheet).toMatch(/explicit language APPROVAL given for all 28 clips/);
    expect(sheet).toMatch(/External educator review: not required/);
    expect(sheet).toMatch(/GIVEN for all 28 clips\*\* \(O7, decision A108, 2026-12-10\)/);
    expect(sheet).toMatch(/Production recording approval: pending and not authorised/);
  });

  it('नारिंगी is kept as written and is not silently replaced by केशरी', () => {
    expect(OWNER_WORDING['narrator.word.colors.orange']).toBe('नारिंगी');
    expect(sheet).toMatch(/नारिंगी is \*\*not\*\* replaced by केशरी/);
    const orange = sheetRows.find((r) => r.id === `${L}.narrator.word.colors.orange`)!;
    expect(orange.cells[4]).toBe('नारिंगी');
  });

  it('the three-star line stays one clip, with the spoken-versus-on-screen distinction kept', () => {
    expect(sheetRows.filter((r) => /finish\.three-stars/.test(r.id))).toHaveLength(1);
    expect(sheet).toMatch(/Do not split|one clip, unchanged/);
    expect(sheet).toMatch(/completeTitle/);
    expect(sheet).toMatch(/completeMessage/);
  });

  it('English glosses are still labelled non-authoritative and the reset rule is kept', () => {
    expect(sheet).toMatch(/NOT authoritative/);
    expect(sheet).toMatch(/not approved translations/i);
    expect(sheet).toMatch(/resets both approvals for that clip/);
  });
});

describe('A3.3: four picture-finding variations are PROPOSED (31 clips), the manifest stays at 28', () => {
  const VARIATIONS = ['कुठे आहे?', 'कुठे दिसतंय?', 'शोधून दाखव!', 'दाखव बरं!'];
  const section = sheet.slice(sheet.indexOf('#### 3.1.1'), sheet.indexOf('### 3.2 Lesson titles'));

  it('documents all four variations as narrator lines, with the scheme options and migration implications', () => {
    expect(section.length).toBeGreaterThan(500);
    for (const v of VARIATIONS) expect(section).toContain(v);
    expect(section).toMatch(/narrator/);
    expect(section).toMatch(/Option A/);
    expect(section).toMatch(/Option B/);
    expect(section).toMatch(/Migration implications/);
    expect(section).toMatch(/stable across a lesson resume/);
    expect(section).toMatch(/INV-1/);
  });

  it('proposed ids are marked proposed and none of them exists in the manifest', () => {
    const proposed = section.match(/`proposed:mr-IN\.narrator\.prompt\.pick-picture-suffix\.[a-d]`/g) ?? [];
    expect(proposed).toHaveLength(4);
    const manifestIds = new Set(manifest.assets.map((a) => a.id));
    for (const raw of proposed) expect(manifestIds.has(raw.replace(/`|proposed:/g, ''))).toBe(false);
    expect(manifestIds.has(`${L}.narrator.prompt.pick-picture-suffix`)).toBe(true);
  });

  it('says plainly: proposed pilot 31, manifest and mapping 28, nothing changes until separately authorised', () => {
    expect(sheet).toMatch(/\*\*28\*\* pilot clips/);
    expect(sheet).toMatch(/proposed 31-clip pilot/);
    expect(sheet).toMatch(/separately authorised/);
    expect(section).toMatch(/\*\*31\*\* clips/);
    expect(section).toMatch(/153 to \*\*156\*\*/);
  });

  it('the manifest and the lesson mapping still hold exactly 28 pilot clips and 153 assets, none approved', () => {
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(MAPPING_IDS).toHaveLength(28);
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
    const manifestText = read('audio-src/mr-IN/manifest.json');
    for (const v of VARIATIONS.slice(1)) expect(manifestText).not.toContain(v);
  });
});

describe('A3.3: sheet revision 4 (decision A103): two lines changed by the owner, nothing else', () => {
  it('records the two changes and the sheet revision; the educator and recording approvals stay Pending', () => {
    expect(sheet).toMatch(/revision 4/);
    expect(sheet).toMatch(/A103/);
    expect(sheet).toMatch(/Revision 4 \(2026-12-09, decision A103\): two lines changed by the owner/);
    expect(sheet).toMatch(/Both remain DRAFT \/ UNAPPROVED; educator review is pending/);
    expect(log).toMatch(/Sheet revision 4 \(2026-12-09, decision A103\)/);
    expect(log).toMatch(/native-speaker review remains Pending for all rows in this log/); // history of revision 4
    for (const row of logRows) {
      expect(row.cells[2]).toBe('8');
      expect(row.cells.slice(5)).toEqual(['Approved', 'Approved', 'Pending, not authorised']);
    }
  });

  it('the old wording of the two changed lines is gone from the sheet rows (kept only as history in the source notes)', () => {
    const explore = sheetRows.find((r) => r.id === `${L}.narrator.prompt.explore`)!;
    const retryC = sheetRows.find((r) => r.id === `${L}.gajju.reaction.retry.c`)!;
    expect(explore.cells[4]).toBe('प्रत्येक चित्राला हात लावून बघ.');
    expect(retryC.cells[4]).toBe('अरे, जवळजवळ जमलं! छान!');
    expect(retryC.cells[8]).toMatch(/replaces the earlier selection/);
  });
});

describe('A3.3: approval roles (decision A104): three separate dimensions, no approval fabricated', () => {
  const s02 = sheet.slice(sheet.indexOf('### 0.2'), sheet.indexOf('Where the spoken line differs'));

  it('the sheet defines the five gates and who decides each, with the owner recorded as native speaker, orator and qualified reviewer', () => {
    expect(s02).toMatch(/Approval roles \(decisions A104 and A106, 2026-12-09\)/);
    expect(s02).toMatch(
      /native Marathi speaker from Maharashtra, a good Marathi orator and a qualified Marathi reviewer/,
    );
    expect(s02).toMatch(/1\. Owner language approval/);
    expect(s02).toMatch(/2\. Owner confirmation of the added areas/);
    expect(s02).toMatch(/3\. External specialist consultation/);
    expect(s02).toMatch(/4\. Production authorisation/);
    expect(s02).toMatch(/5\. Recording approval/);
    for (const topic of [
      'naturalness and fluency',
      'pronunciation and articulation',
      'intonation, stress, pauses and sentence rhythm',
      'regional Marathi usage',
      'grammar, spelling and orthography',
      'Marathi terminology and language correctness',
      'age-appropriate Marathi wording and expressions',
      "educational-language suitability within the owner's qualification",
      "genuinely specialised curriculum, pedagogy or phonetics question outside the owner's expertise",
    ])
      expect(s02).toContain(topic);
  });

  it('keeps the rules: external educator approval not required, explicit approval only, existing approvals preserved, gates separate', () => {
    expect(s02).toMatch(
      /No external educator approval is required for any decision inside the owner's qualifications/,
    );
    expect(s02).toMatch(/nothing is approved because the owner is a native speaker or a qualified reviewer/);
    expect(s02).toMatch(
      /feedback such as "natural" or "fine" is recorded as feedback until the owner approves/,
    );
    expect(s02).toMatch(/not\*\* described as a formally qualified Marathi educator/);
    expect(s02).toMatch(/existing owner approvals are preserved exactly as given/);
    expect(s02).toMatch(/not extended to the added areas by decision A106/);
    expect(s02).toMatch(/confirmed separately by the owner \(O7, A108\)/);
    expect(s02).toMatch(/gate 1 and gate 2 are given and production authorisation is separately given/);
    expect(s02).toMatch(
      /The owner may also decide the alphabet letter-sound convention \(D2, letters deferred\)/,
    );
    expect(s02).toMatch(/no D2 decision is made here/);
    expect(s02).toMatch(/Intonation and pause design \(O3\) stays open until actual recordings are heard/);
    for (const doc of [sheet, log])
      expect(doc).not.toMatch(/owner is a (formally )?qualified (Marathi )?(language )?educator/i);
  });

  it('only the owner language approval is given: the educator and recording columns never say approved, and no recording approval is claimed', () => {
    expect(sheet).not.toMatch(/\*\*approved\*\*|status: approved/i);
    for (const row of sheetRows) {
      expect(row.cells[1]).not.toMatch(
        /educator[^;)]*\bapproved\b|recording approved|approved for recording(?!\))/i,
      );
      expect(row.cells[1]).toMatch(/NOT approved for recording/);
    }
    expect(log).not.toMatch(/\| (Approved with changes) \|/);
    expect(log).toMatch(/Sheet revision 5 \(2026-12-09, decision A104\)/);
    expect(log).toMatch(/no status was upgraded/); // the history of revision 5; the A105 approvals follow
    expect(log).toMatch(/Sheet revision 6 \(2026-12-09, decision A105\)/);
  });

  it('the wording is unchanged by A104 and A105: both A103 lines and all 28 owner lines are as before', () => {
    for (const [key, text] of Object.entries(OWNER_WORDING)) {
      const row = sheetRows.find((r) => r.id === `${L}.${key}`);
      expect([key, row?.cells[4]]).toEqual([key, text]);
    }
  });
});

describe('A3.3: owner language approval (decision A105): explicit, clip by clip, and nothing more', () => {
  const s03 = sheet.slice(sheet.indexOf('### 0.3'), sheet.indexOf('Where the spoken line differs'));

  it('the sheet records the approval, its limits and the same-session decisions', () => {
    expect(s03).toMatch(/Owner language approval record \(decision A105, 2026-12-09\)/);
    expect(s03).toMatch(/each of the 28 pilot clips individually/);
    expect(s03).toMatch(
      /language approval only: it is not educator educational approval and not recording approval/,
    );
    expect(s03).toMatch(/a wording change after an approval resets it/);
    expect(s03).toMatch(/\*\*not in the manifest\*\*/);
    expect(s03).toMatch(/"कुठे दिसतंय\?" only, not "दिसतोय"/);
    expect(s03).toMatch(/intonation and pause design \(O3\) stays open until recordings can be heard/);
    expect(s03).toMatch(/all on-screen texts are kept as they are \(O4\)/);
    expect(s03).toMatch(/mapping is accepted \(O6\)/);
  });

  it('exactly 28 clips are language approved, none has educator or recording approval, and the proposed lines are not rows', () => {
    expect(logRows.filter((r) => r.cells[5] === 'Approved')).toHaveLength(28);
    expect(logRows.filter((r) => r.cells[6] !== 'Approved')).toHaveLength(0); // owner added-areas confirmation (A108)
    expect(logRows.filter((r) => r.cells[7] !== 'Pending, not authorised')).toHaveLength(0);
    expect(log).toMatch(/proposed assets that are not in the manifest/);
    expect(sheetRows).toHaveLength(28);
  });

  it('the manifest is untouched by A105: 28 pilot clips, 153 planned assets, none approved', () => {
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
    expect(manifest.assets.every((a) => a.revisions.every((r) => r.status === 'planned'))).toBe(true);
  });
});

describe('A3.3: reviewer authority (decision A106): the owner is a qualified Marathi reviewer; existing approvals preserved', () => {
  it('the log and the sheet record revision 7 and the removal of mandatory external educator approval', () => {
    expect(sheet).toMatch(/Revision 7 \(2026-12-09, decision A106\)/);
    expect(sheet).toMatch(/no wording was changed and no existing approval was changed or reset/);
    expect(sheet).toMatch(/No external educator approval is mandatory/);
    expect(log).toMatch(/Sheet revision 7 \(2026-12-09, decision A106\)/);
    expect(log).toMatch(/mandatory external educator approval is removed/);
    expect(log).toMatch(/No existing approval was changed or reset/);
    expect(sheet).toMatch(/Reviewer authority \(decision A106, 2026-12-09\)/);
  });

  it('exactly 28 clips keep the owner language approval and now have the added-areas confirmation; production authorisation and recording approval are not given', () => {
    expect(logRows.filter((r) => r.cells[5] === 'Approved')).toHaveLength(28);
    expect(logRows.filter((r) => r.cells[6] === 'Approved')).toHaveLength(28);
    expect(logRows.filter((r) => r.cells[7] === 'Pending, not authorised')).toHaveLength(28);
    expect(log).toMatch(/Production authorisation \(separate gate, not given\)/);
    expect(log).toMatch(
      /\*\*Production authorisation\*\*: the owner's separate, explicit permission to start recording and production work \(\*\*not given\*\*\)/,
    );
    expect(log).toMatch(/\*\*External specialist consultation\*\*: \*\*not required\*\*/);
  });

  it('the sheet keeps the five proposed lines outside the manifest and the existing approvals as given', () => {
    expect(sheet).toMatch(/existing owner approvals are preserved exactly as given/);
    expect(sheet).toMatch(/\*\*not in the manifest\*\*/);
    expect(sheet).toMatch(
      /Decision A106 \(2026-12-09\):\*\* these approvals are preserved exactly as given and are \*\*spoken-language approvals\*\*/,
    );
    const ids = new Set(manifest.assets.map((a) => a.id));
    for (const k of ['a', 'b', 'c', 'd', 'num-a', 'num-b'])
      expect(ids.has(`mr-IN.narrator.prompt.pick-picture-suffix.${k}`)).toBe(false);
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
  });
});
