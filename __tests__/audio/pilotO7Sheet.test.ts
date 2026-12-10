import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest } from '../../scripts/audio/manifest';

/**
 * O7 owner review and confirmation sheet (decisions A107 and A108): additional-area confirmation only. The owner's
 * decisions are recorded (Approve on all 33 rows, no revisions); every existing approval is preserved, the five proposed
 * lines stay outside the manifest, and no recording or production gate is opened.
 */
const ROOT = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const o7 = read('docs/audio-pilot-o7-review-sheet.md');
const sheet = read('docs/audio-pilot-script-sheet.md');
const log = read('docs/audio-pilot-review-log.md');
const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;

const cellsOf = (line: string) =>
  line
    .replace(/^\||\|\s*$/g, '')
    .split('|')
    .map((c) => c.trim());
const dataRows = o7
  .split('\n')
  .filter((l) => /^\| (\d+|P\d) \|/.test(l))
  .map(cellsOf)
  .filter((c) => c.length === 11);
const clipRows = dataRows.filter((r) => /^\d+$/.test(r[0]));
const lineRows = dataRows.filter((r) => /^P\d$/.test(r[0]));

const sheetRows = sheet
  .split('\n')
  .filter((l) => /^\| `mr-IN\./.test(l))
  .map((l) => {
    const c = cellsOf(l);
    return { id: c[0].replace(/`/g, ''), marathi: c[4] };
  });

const PROPOSED: Record<string, [string, string]> = {
  P1: ['proposed:mr-IN.narrator.prompt.pick-picture-suffix.b', 'कुठे दिसतंय?'],
  P2: ['proposed:mr-IN.narrator.prompt.pick-picture-suffix.c', 'शोधून दाखव!'],
  P3: ['proposed:mr-IN.narrator.prompt.pick-picture-suffix.d', 'दाखव बरं!'],
  P4: ['proposed:mr-IN.narrator.prompt.pick-picture-suffix.num-a', 'हा अंक शोधून दाखव!'],
  P5: ['proposed:mr-IN.narrator.prompt.pick-picture-suffix.num-b', 'हा अंक दाखव बरं!'],
};

describe('O7 sheet: structure and wording', () => {
  it('has exactly the 28 pilot clips, in order, with the exact Marathi of the script sheet', () => {
    expect(sheetRows).toHaveLength(28);
    expect(clipRows).toHaveLength(28);
    clipRows.forEach((row, i) => {
      expect(row[1].replace(/`/g, '')).toBe(sheetRows[i].id);
      expect(row[2]).toBe(sheetRows[i].marathi);
    });
  });

  it('has exactly the five proposed lines with their exact wording, and "कुठे दिसतोय?" is not approved', () => {
    expect(lineRows).toHaveLength(5);
    for (const row of lineRows) {
      const [id, marathi] = PROPOSED[row[0]];
      expect(row[1].replace(/`/g, '')).toBe(id);
      expect(row[2]).toBe(marathi);
      expect(row[3]).toMatch(/Wording approved \(A105\); not in the manifest/);
    }
    expect(lineRows[0][3]).toMatch(/"कुठे दिसतोय\?" is NOT approved/);
    expect(o7).not.toMatch(/\| कुठे दिसतोय\? \|/);
  });

  it('covers the five additional review areas and shows each existing approval for reference', () => {
    for (const area of [
      'Grammar and sentence construction',
      'Spelling and orthography',
      'Marathi terminology and word choice',
      'Age-appropriate language for ages 2 to 8',
      'Educational-language suitability',
    ])
      expect(o7).toContain(area);
    for (const row of clipRows) expect(row[3]).toBe('Owner language approval: Approved (A105)');
  });
});

describe('O7 sheet: the owner decisions are recorded exactly (decision A108)', () => {
  it('every one of the 33 rows records Approve in all five areas and overall, with no correction', () => {
    expect(clipRows).toHaveLength(28);
    expect(lineRows).toHaveLength(5);
    for (const row of [...clipRows, ...lineRows]) {
      for (const i of [4, 5, 6, 7, 8, 9]) expect([row[0], i, row[i]]).toEqual([row[0], i, 'Approve']);
      expect(row[10]).toBe('None');
    }
    for (const row of [...clipRows, ...lineRows]) expect(row.join('|')).not.toMatch(/Needs revision|Pending/);
  });

  it('the whole-sheet decisions are Approve with the owner reference and date; no box is ticked', () => {
    const whole = o7.split('\n').filter((l) => l.startsWith('| O7 additional-area confirmation'));
    expect(whole).toHaveLength(2);
    for (const line of whole) {
      const c = cellsOf(line);
      expect(c[1]).toBe('Approve');
      expect(c[2]).toBe('Owner O7 decision, row by row, confirmed 2026-12-10');
      expect(c[3]).toBe('2026-12-10');
    }
    expect(o7).not.toMatch(/\[[xX]\]/);
  });

  it('is still additional-area confirmation only: no naturalness re-asked, not recording approval, not production authorisation', () => {
    const top = o7.split('\n').slice(0, 4).join('\n');
    expect(top).toMatch(/DRAFT/);
    expect(top).toMatch(/ADDITIONAL-AREA CONFIRMATION ONLY/);
    expect(top).toMatch(/Approve for all five areas on all 33 rows/);
    expect(top).toMatch(/did not re-ask any naturalness decision/);
    expect(top).toMatch(
      /NOT recording approval and NOT production authorisation: NO clip is approved for recording/,
    );
    expect(o7).toMatch(/Not a repeat of the naturalness review/);
  });

  it('section 8 records the decisions, the attention-point rows approved as written, and the unchanged gates', () => {
    const s8 = o7.slice(o7.indexOf('## 8.'));
    expect(s8).toMatch(/Record of the owner's O7 decisions \(decision A108, 2026-12-10\)/);
    expect(s8).toMatch(/rows 1 to 28 and P1 to P5/);
    expect(s8).toMatch(/No row was marked Needs revision or left Pending, and no correction was given/);
    expect(s8).toMatch(/\(2, 7, 19, 24, 25, P1, P2, P4, P5\) were approved \*\*as written\*\*/);
    expect(s8).toMatch(/Gate 2[^.]*is \*\*given\*\*/);
    expect(s8).toMatch(/production authorisation and recording approval are not given\*\*/);
    expect(s8).toMatch(/O3 stays open\*\*/);
    expect(s8).toMatch(/Q11\.3 \(technical changes\) is NOT YET/);
  });
});

describe('O7 sheet: preserved approvals and closed gates', () => {
  it('all 28 existing language approvals are intact, and the log records the added-areas confirmation (A108) with recording approval still pending', () => {
    const rows = log
      .split('\n')
      .filter((l) => /^\| `mr-IN\./.test(l))
      .map(cellsOf);
    expect(rows).toHaveLength(28);
    for (const r of rows) expect(r.slice(5)).toEqual(['Approved', 'Approved', 'Pending, not authorised']);
    expect(log).toMatch(/owner language approval 28 of 28/);
    expect(log).toMatch(/owner added-areas confirmation 28 of 28/);
  });

  it('the five proposed lines stay outside the manifest, which is unchanged: 28 pilot, 153 planned, 0 approved', () => {
    const ids = new Set(manifest.assets.map((a) => a.id));
    for (const [id] of Object.values(PROPOSED)) expect(ids.has(id.replace('proposed:', ''))).toBe(false);
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
    expect(o7).toMatch(/\*\*not in the manifest\*\*/);
  });

  it('O3 stays open; recording approval and production authorisation are not given or asked; no external contact', () => {
    expect(o7).toMatch(/O3 stays open\*\* until actual recordings are heard/);
    expect(o7).toMatch(/\*\*Production authorisation\*\* and \*\*recording approval\*\* are not given/);
    expect(o7).toMatch(/recording is not authorised/);
    expect(o7).toMatch(/Q11\.3 \(technical changes\) is NOT YET/);
    expect(o7).toMatch(/No ElevenLabs audio, no contact with any specialist or artist, no A3\.4, no M5/);
    expect(o7).not.toMatch(/https?:\/\//);
    expect(o7).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  });
});
