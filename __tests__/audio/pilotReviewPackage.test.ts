import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest } from '../../scripts/audio/manifest';

/**
 * Documentation consistency for the educator and native-speaker review package (revision 2, decision A100):
 * the owner's wording is shown exactly, every question has its decision fields, nothing is ticked or approved,
 * and the manifest still holds 28 pilot clips, 153 planned assets and none approved.
 */
const ROOT = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const pkg = read('docs/audio-pilot-educator-review-package.md');
const sheet = read('docs/audio-pilot-script-sheet.md');
const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;

const section = (from: string, to: string) => pkg.slice(pkg.indexOf(from), pkg.indexOf(to));
const ownerRows = sheet
  .split('\n')
  .filter((l) => /^\| `mr-IN\./.test(l))
  .map((l) => {
    const cells = l
      .replace(/^\||\|\s*$/g, '')
      .split('|')
      .map((c) => c.trim());
    return { id: cells[0].replace(/`/g, ''), marathi: cells[4] };
  });
const ownerLines = ownerRows.map((r) => r.marathi);

describe('review package: banner, roles and status', () => {
  it('is revision 9 and DRAFT at the top, owner language and added-areas approved, external review not required, NOT approved for recording', () => {
    const top = pkg.split('\n').slice(0, 4).join('\n');
    expect(top).toMatch(/DRAFT/);
    expect(top).toMatch(/explicit language approval, clip by clip, for the 28 pilot clips/);
    expect(top).toMatch(/NO line is approved for recording/);
    expect(top).toMatch(/External educator review is no longer required/);
    expect(top).toMatch(
      /confirmation of the added areas[^.]*is GIVEN for all 28 clips and the five proposed lines/,
    );
    expect(top).toMatch(/production authorisation and recording approval are NOT given/);
    expect(pkg).toMatch(/Revision 9/);
    expect(pkg).toMatch(/Recording is not authorised/);
  });

  it('ticks appear only in the Native speaker rows, the Q1 colour grid and exactly nine Owner (final confirmation) rows; never in Educator rows', () => {
    const lines = pkg.split('\n');
    const ticked = lines.filter((l) => /\[[xX]\]/.test(l));
    expect(ticked.length).toBeGreaterThan(0);
    for (const line of ticked)
      expect(
        /^\| (Native Marathi Speaker \||Owner \(final confirmation\) \||[^|]+ \([a-z]+\) \|)/.test(line),
      ).toBe(true);
    for (const line of lines.filter((l) => /^\| External specialist \(optional; not required\) \|/.test(l)))
      expect(line).not.toMatch(/\[[xX]\]/);
    // exactly the nine confirmed questions carry an owner tick, each with its reference and date
    const ownerTicked = lines.filter((l) => /^\| Owner \(final confirmation\) \|.*\[x\]/.test(l));
    expect(ownerTicked).toHaveLength(9);
    for (const line of ownerTicked) {
      expect(line).toMatch(/Owner language approval, clip by clip, 2026-12-09/);
      expect(line).toMatch(/2026-12-09 \|$/);
    }
    // Q12 is not ticked by the owner (O3 is open)
    const q12 = pkg.slice(pkg.indexOf('### Q12.'), pkg.indexOf('## Part D.'));
    expect(q12.split('\n').find((l) => l.startsWith('| Owner (final confirmation) |'))).not.toMatch(
      /\[[xX]\]/,
    );
    expect(pkg).toMatch(
      /No line is approved by the owner for spoken language, by an educator for educational content, or for recording|NO line is approved for recording/,
    );
  });

  it('keeps the roles distinct: optional specialist, owner language feedback, owner confirmation', () => {
    expect(pkg).toMatch(/The roles stay distinct/);
    expect(pkg).toMatch(/\*specialist consultation\*/);
    expect(pkg).toMatch(/the owner's \*language feedback\*/);
    expect(pkg).toMatch(/\*owner confirmation and explicit approval\*/);
    for (const role of [
      'External specialist (optional; not required)',
      'Native Marathi Speaker',
      'Owner (final confirmation)',
    ])
      expect(pkg).toContain(role);
    expect(pkg).not.toContain('| Qualified Marathi Educator |');
  });

  it('shows all 28 owner-selected Marathi lines exactly as recorded in the script sheet', () => {
    expect(ownerLines).toHaveLength(28);
    for (const line of ownerLines) expect(pkg).toContain(line);
    // and each id's own row in Part D carries exactly that line (a change in one place is caught)
    for (const { id, marathi } of ownerRows) {
      const row = pkg.split('\n').find((l) => l.startsWith(`| \`${id}\` |`));
      expect([id, row?.includes(`| ${marathi} |`)]).toEqual([id, true]);
    }
    expect(pkg).not.toContain('केशरी');
  });
});

describe('review package: the revision-2 changes', () => {
  it('Q1, Q2 and Q3 require judging the complete joined sequence', () => {
    for (const [from, to] of [
      ['### Q1.', '### Q2.'],
      ['### Q2.', '### Q3.'],
      ['### Q3.', '### Q4.'],
    ]) {
      const q = section(from, to);
      expect(q).toMatch(/COMPLETE joined sequence/);
      expect(q).toMatch(/→ \(pause\) →/);
    }
  });

  it('Q1 keeps both forms of variation 2 as alternatives for educator review', () => {
    const q = section('### Q1.', '### Q2.');
    expect(q).toContain('कुठे दिसतंय?');
    expect(q).toContain('कुठे दिसतोय?');
    expect(q).toMatch(/alternative requiring educator review/);
  });

  it('Q6 consolidates the explore instruction: full sentence, three contexts, one recommended sentence, explicit register', () => {
    const q = section('### Q6.', '### Q7.');
    expect(q).toContain('प्रत्येक चित्राला हात लावून बघा.');
    for (const context of ['Picture lessons', 'Numbers lesson', 'Colours lesson'])
      expect(q).toContain(context);
    expect(q).toMatch(/recommend ONE natural sentence that works for picture, number and colour lessons/);
    expect(q).toMatch(/#### Q6\.1/);
    expect(q).toMatch(/#### Q6\.2 Register/);
    expect(q).toMatch(/#### Q6\.3 Is "चित्र"/);
    expect(q).toMatch(/register decision is its own decision/);
    expect(q).toContain('बघ.');
    expect(q).toContain('बघा.');
  });

  it('Q7 and Q8 are kept only as pointers to Q6, so earlier references stay valid', () => {
    expect(section('### Q7.', '### Q8.')).toMatch(/merged into Q6/);
    expect(section('### Q8.', '### Q9.')).toMatch(/merged into Q6/);
  });

  it('Q9.10 is no longer a reviewer question and is owner-only Q11.4', () => {
    const q9 = section('### Q9.', '### Q10.');
    expect(q9).not.toMatch(/\| Q9\.10 \|/);
    expect(q9).toMatch(/moved to the owner-only decisions as Q11\.4/);
    const q11 = section('### Q11.', '### Q12.');
    expect(q11).toMatch(/\| Q11\.4 \|/);
    expect(q11).toMatch(/Spoken versus on-screen text/);
  });

  it('Q10 has explicit fields for pronunciation examples or audio references, kept outside the repository', () => {
    const q = section('### Q10.', '### Q11.');
    expect(q).toMatch(/Pronunciation examples or audio references/);
    expect(q).toMatch(/Educator's example or audio reference/);
    expect(q).toMatch(/Native speaker's example or audio reference/);
    expect(q).toMatch(/no audio file/);
    expect(q).not.toMatch(/https?:\/\//);
  });

  it('Q12 asks whether the 250 ms gap sounds natural and whether any clip needs a different pause or intonation', () => {
    const q = section('### Q12.', '## Part D.');
    expect(q).toMatch(/250 ms/);
    expect(q).toMatch(/Pause natural\?/);
    expect(q).toMatch(/Different pause needed\?/);
    expect(q).toMatch(/Intonation to change\?/);
    expect(q).toMatch(/Decision and sign-off for Q12/);
  });

  it('every reviewer question has a decision and sign-off block, and Q11 is owner-only', () => {
    for (const ref of ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6.1', 'Q6.2', 'Q6.3', 'Q10', 'Q12'])
      expect(pkg).toContain(`**Decision and sign-off for ${ref}`);
    expect(section('### Q11.', '### Q12.')).toMatch(/Owner decision/);
  });
});

describe('review package: the proposal stays a proposal', () => {
  it('states 28 pilot clips, 153 assets and none approved today, and 33 only as a proposal', () => {
    expect(pkg).toMatch(/\*\*28\*\* pilot clips \(153 assets, none approved\)/);
    expect(pkg).toMatch(/\*\*33\*\*/);
    expect(pkg).toMatch(/does not change until a separate authorisation/);
    expect(pkg).toMatch(/This package authorises none of that/);
  });

  it('the manifest is unchanged: 28 pilot clips, 153 planned assets, none approved, no proposed id', () => {
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
    const ids = new Set(manifest.assets.map((a) => a.id));
    for (const k of ['a', 'b', 'c', 'd', 'num-a', 'num-b'])
      expect(ids.has(`mr-IN.narrator.prompt.pick-picture-suffix.${k}`)).toBe(false);
  });

  it('records roles only: no email address or link to a person', () => {
    expect(pkg).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
    expect(pkg).not.toMatch(/https?:\/\//);
  });
});

describe("review package: the native speaker's answers (Part G) are recorded, not approvals", () => {
  const g = pkg.slice(pkg.indexOf('## Part G.'));

  it('Part G exists, labels the answers as native-speaker only, out of order, and not approvals', () => {
    expect(g.length).toBeGreaterThan(1500);
    expect(g).toMatch(/recorded as the \*\*Native Marathi Speaker\*\* role only/);
    expect(g).toMatch(/not recorded as educator review, and not as owner confirmation or recording approval/);
    expect(g).toMatch(/before\*\* the educator, out of the planned order/);
    expect(g).toMatch(/not approvals/);
  });

  it('records the answers given: Q1 both forms, Q2 both commands, Q5 separate pools, Q6.1 option B, Q6.2 informal, Q6.3 keep', () => {
    for (const text of [
      'Both "कुठे दिसतंय?" and "कुठे दिसतोय?" are fine',
      '"हा अंक शोधून दाखव!" and "हा अंक दाखव बरं!" are both natural and clear',
      'Separate colour and number pools',
      'Option B: प्रत्येक चित्राला हात लावून बघ.',
      'All narrator direct commands informal',
      'Keep "चित्र" for all lessons',
      'Cannot judge without recordings',
      'level, unfinished tone before a question',
    ])
      expect(g).toContain(text);
  });

  it('the two wording changes are the owner-selected wording now (revision 5): Part D shows the new lines, not the old', () => {
    expect(g).toMatch(/Wording changes, now the owner's selected wording/);
    expect(g).toMatch(/adopted by the owner as the selected `explore` wording/);
    expect(g).toMatch(/adopted by the owner as the selected `retry\.c` wording/);
    expect(g).toMatch(/still DRAFT \/ UNAPPROVED; educator review is pending/);
    const partD = pkg.slice(pkg.indexOf('## Part D.'), pkg.indexOf('## Part E.'));
    expect(partD).toContain('प्रत्येक चित्राला हात लावून बघ.');
    expect(partD).not.toContain('प्रत्येक चित्राला हात लावून बघा.');
    expect(partD).toContain('अरे, जवळजवळ जमलं! छान!');
    expect(partD).not.toContain('हरकत नाही, पुन्हा करून बघ!');
    expect(g).toMatch(/native-speaker status for every clip stays Pending/);
  });

  it('the intonation answer is recorded as an open design question that could add clips', () => {
    expect(g).toMatch(/G\.4/);
    expect(g).toMatch(/adds clips beyond the proposed 33/);
    expect(g).toMatch(/Nothing is decided and nothing is changed/);
  });

  it('lists what is still open: the owner added-areas confirmation, O3, Q11.3, production authorisation and recording approval', () => {
    const rest = g.slice(g.indexOf('### G.5'), g.indexOf('### G.6'));
    expect(rest).toMatch(/confirmation of the added areas/);
    expect(rest).toMatch(/No external educator review is required/);
    expect(rest).toMatch(/O3/);
    expect(rest).toMatch(/Q11\.3/);
    expect(rest).toMatch(/NOT YET/);
    expect(rest).toMatch(/Production authorisation/);
    expect(rest).toMatch(/recording approval/);
  });
});

describe('review package: Q10 native-speaker observations and Q11 owner decisions (revision 4)', () => {
  const q10 = section('### Q10.', '### Q11.');
  const q11 = section('### Q11.', '### Q12.');
  const g7 = pkg.slice(pkg.indexOf('### G.7'));
  const tableRows = (text: string) =>
    text
      .split('\n')
      .filter((l) => l.startsWith('|'))
      .map((l) =>
        l
          .replace(/^\||\|\s*$/g, '')
          .split('|')
          .map((c) => c.trim()),
      );

  const OBSERVATIONS: Record<string, [string, string]> = {
    चार: ['Pronounce initial च clearly; do not turn it into ज.', 'None'],
    पाच: ['Pronounce final च clearly without adding an extra vowel.', 'None'],
    निळा: [
      'ळ is the Marathi retroflex lateral, clearly distinct from ल.',
      'Written comparison: निळा with लाल',
    ],
    पिवळा: ['Preserve the middle व and pronounce ळ distinctly.', 'Written comparison: पिवळा with हिरवा'],
    नारिंगी: ['Keep the अनुस्वार nasal natural before ग; do not make it a separate syllable.', 'None'],
    तीन: ['Sustain ई naturally as a long vowel without exaggeration.', 'Written comparison: तीन with दोन'],
    'other words': ['No additional special pronunciation notes.', 'None'],
  };

  it('Q10 records the native speaker observations exactly, with the educator columns blank', () => {
    const rows = tableRows(q10);
    for (const [word, [note, ref]] of Object.entries(OBSERVATIONS)) {
      const row = rows.find((r) => r[0] === word && r.length === 5);
      expect(row).toBeDefined();
      expect([row![1], row![2]]).toEqual(['', '']); // educator note and reference stay blank
      expect([row![3], row![4]]).toEqual([note, ref]);
    }
  });

  it('Q10 is complete on the native-speaker side only, is not educator approval, and invents no audio example or reference', () => {
    const native = q10.split('\n').find((l) => l.startsWith('| Native Marathi Speaker |'))!;
    expect(native).toMatch(/\[x\] Notes and references complete/);
    expect(native).not.toMatch(/\[x\] Notes incomplete/);
    expect(native).toMatch(/COMPLETE from the native-speaker side/);
    expect(native).toMatch(/not qualified educator approval/);
    expect(
      q10.split('\n').find((l) => l.startsWith('| External specialist (optional; not required) |')),
    ).not.toMatch(/\[[xX]\]/);
    const owner = q10.split('\n').find((l) => l.startsWith('| Owner (final confirmation) |'))!;
    expect(owner).toMatch(/\[x\] Notes and references complete/);
    expect(owner).toMatch(/the educator keeps letter names, sounds and teaching conventions/);
    expect(q10).not.toMatch(/https?:\/\//);
    expect(g7).toMatch(/No audio example or external reference was given or invented/);
  });

  it('Q11 records the owner decisions: Option B, 33 without the optional question, NOT YET, Q11.4 decided (keep all screen texts)', () => {
    const row = (id: string) => tableRows(q11).find((r) => r[0] === id)!;
    expect(row('Q11.1')[3]).toMatch(/Option B/);
    expect(row('Q11.1')[3]).toMatch(/\.num-a/);
    expect(row('Q11.1')[3]).toMatch(/\.num-b/);
    expect(row('Q11.1')[3]).toMatch(/only when implementation is separately authorised/);
    expect(row('Q11.2')[3]).toMatch(/33 clips/);
    expect(row('Q11.2')[3]).toMatch(/without\*\* the optional/);
    expect(row('Q11.2')[3]).toMatch(/not changed \(28 pilot clips, 153 planned assets\)/);
    expect(row('Q11.3')[3]).toMatch(/NOT YET/);
    expect(row('Q11.3')[3]).toMatch(
      /No change to the manifest, lesson mapping, application code or implementation tests/,
    );
    expect(row('Q11.4')[3]).toMatch(/DECIDED \(2026-12-09, decision A105\): keep all six screen texts/);
    for (const screen of ['explore', 'welcome', 'try again', 'lesson titles', 'right answer', 'completion'])
      expect(row('Q11.4')[3]).toContain(screen);
    expect(row('Q11.4')[3]).toMatch(/supersedes/);
    expect(row('Q11.4')[3]).toMatch(/no screen text changes/);
  });

  it('the informal "बघ" is now the owner-selected explore wording (A103), still subject to educator review', () => {
    expect(g7).toMatch(/Update \(revision 5, 2026-12-09\)/);
    expect(g7).toMatch(/subject to educator review/);
    expect(g7).toMatch(/on-screen text "प्रत्येकावर बोट ठेवा" is unchanged/);
  });

  it('does not expand the manifest or approve anything: 28 pilot clips, 153 planned, none approved', () => {
    expect(g7).toMatch(/the manifest still holds 28 pilot clips and 153 planned assets/);
    expect(g7).toMatch(/Recording approval: not authorised for any clip/);
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
  });
});

describe('review package: approval roles (revision 6, decision A104)', () => {
  const partA = pkg.slice(pkg.indexOf('## Part A.'), pkg.indexOf('## Part B.'));
  const g8 = pkg.slice(pkg.indexOf('### G.8'));

  it('Part A defines the five gates and the rules (revision 8, decision A106)', () => {
    expect(partA).toMatch(
      /native Marathi speaker from Maharashtra, a good Marathi orator and a qualified Marathi reviewer/,
    );
    expect(partA).toMatch(/\*\*1\. Owner language approval\*\*/);
    expect(partA).toMatch(/\*\*2\. Owner confirmation of the added areas\*\*/);
    expect(partA).toMatch(/\*\*3\. External specialist consultation\*\*/);
    expect(partA).toMatch(/\*\*4\. Production authorisation\*\*/);
    expect(partA).toMatch(/\*\*5\. Recording approval\*\*/);
    expect(partA).toMatch(
      /\*\*GIVEN\*\* for 28 of 28 clips and five proposed lines \(O7, A108, 2026-12-10\); a \*\*prerequisite for recording approval\*\*/,
    );
    expect(partA).toMatch(/\*\*NOT REQUIRED\*\*/);
    expect(partA).toMatch(
      /No external educator approval is required for any decision inside the owner's qualifications/,
    );
    expect(partA).toMatch(/never inferred from being a native speaker or a qualified reviewer/);
    expect(partA).toMatch(/\*\*not\*\* described as a formally qualified Marathi educator/);
    expect(partA).toMatch(/existing owner approvals are preserved exactly as given/);
    expect(partA).toMatch(/not extended to the added areas by decision A106/);
    expect(partA).toMatch(/confirmed separately by the owner \(O7, A108, 2026-12-10\)/);
    expect(partA).toMatch(/production authorisation is not given, so no clip is ready/);
    expect(partA).toMatch(/gates 1 and 2 are given and production authorisation is separately given/);
    expect(partA).toMatch(/Intonation and pause design \(O3\) stays open until actual recordings are heard/);
    expect(partA).toMatch(/both approvals for that line start again/);
  });

  it('Part A maps every review question to a gate, Q10 splitting pronunciation (approved as given) from letter sounds (owner confirmation pending)', () => {
    for (const q of ['Q1 ', 'Q2 ', 'Q3 ', 'Q4 ', 'Q5 ', 'Q6 ', 'Q9.1', 'Q10 ', 'Q11 ', 'Q12 '])
      expect(partA).toContain(`| ${q}`);
    const q10 = partA.split('\n').find((l) => l.startsWith('| Q10 '))!;
    expect(q10).toMatch(/pronunciation and articulation/);
    expect(q10).toMatch(/letter names, sounds and teaching conventions/);
  });

  it("the Native Marathi Speaker rows are the owner's language feedback; the Owner (final confirmation) rows carry the explicit approval, only for the nine confirmed questions", () => {
    expect(partA).toMatch(/"Native Marathi Speaker" rows hold the owner's own \*\*language feedback\*\*/);
    expect(partA).toMatch(
      /"Owner \(final confirmation\)" rows are where the owner's \*\*explicit approval\*\* is recorded/,
    );
    const ownerRows = pkg.split('\n').filter((l) => l.startsWith('| Owner (final confirmation) |'));
    expect(ownerRows.filter((l) => /\[x\]/.test(l))).toHaveLength(9);
  });

  it('G.8 lists E1 to E6 (educator, all pending) and O1 to O6; O1, O2, O4 and O6 are DONE and O3 is STILL OPEN', () => {
    for (const e of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6']) expect(g8).toContain(`| ${e} |`);
    for (const o of ['O1', 'O2', 'O3', 'O4', 'O5', 'O6']) expect(g8).toContain(`| ${o} |`);
    const row = (id: string) => g8.split('\n').find((l) => l.startsWith(`| ${id} |`))!;
    for (const done of ['O1', 'O2', 'O4', 'O6']) expect(row(done)).toMatch(/DONE \(A105, G\.9\)/);
    expect(row('O3')).toMatch(/STILL OPEN/);
    expect(row('O5')).not.toMatch(/DONE/);
    for (const e of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6']) expect(row(e)).not.toMatch(/DONE|approved/i);
  });

  it('G.9 records the approvals without crossing the boundaries', () => {
    const g9 = pkg.slice(pkg.indexOf('### G.9'));
    expect(g9).toMatch(/28 of 28 clips/);
    expect(g9).toMatch(/It is not educator educational approval and not recording approval/);
    expect(g9).toMatch(/\*\*not\*\* "कुठे दिसतोय\?"/);
    expect(g9).toMatch(/\*\*not\*\* in the manifest/);
    expect(g9).toMatch(/STILL OPEN/);
    expect(g9).toMatch(/exactly \*\*nine\*\* boxes are ticked/);
    expect(g9).toMatch(/Q12 is not ticked/);
    expect(g9).toMatch(/Educator educational review: pending on everything \(E1 to E6\)/);
    expect(g9).toMatch(/Recording approval: not authorised for any clip/);
    expect(g9).toMatch(/Q11\.3: NOT YET/);
  });

  it('preserves the owner feedback and both A103 wordings, and never calls the owner a qualified educator', () => {
    expect(g8).toContain('प्रत्येक चित्राला हात लावून बघ.');
    expect(g8).toContain('अरे, जवळजवळ जमलं! छान!');
    expect(g8).toMatch(/Q10 pronunciation observations/);
    expect(pkg).not.toMatch(/owner is a (formally )?qualified (Marathi )?(language )?educator/i);
    for (const word of [
      'Pronounce initial च clearly; do not turn it into ज.',
      'Sustain ई naturally as a long vowel without exaggeration.',
    ])
      expect(pkg).toContain(word);
  });
});

describe('review package: reviewer authority (revision 8, decision A106)', () => {
  const g10 = pkg.slice(pkg.indexOf('### G.10'));

  it('Part A and the sheet show each gate in its exact state: 1 and 2 GIVEN; 3 NOT REQUIRED; 4 and 5 NOT GIVEN', () => {
    const partA = pkg.slice(pkg.indexOf('## Part A.'), pkg.indexOf('## Part B.'));
    const sheet0 = read('docs/audio-pilot-script-sheet.md');
    const s02 = sheet0.slice(sheet0.indexOf('### 0.2'), sheet0.indexOf('### 0.3'));
    for (const text of [partA, s02]) {
      const row = (n: string) => text.split('\n').find((l) => l.startsWith(`| **${n}.`))!;
      expect(row('1')).toMatch(/\*\*GIVEN\*\* for 28 of 28 clips and five proposed lines/);
      expect(row('2')).toMatch(
        /\*\*GIVEN\*\* for 28 of 28 clips and five proposed lines \(O7, A108, 2026-12-10\)/,
      );
      expect(row('3')).toMatch(/\*\*NOT REQUIRED\*\*/);
      expect(row('4')).toMatch(/\*\*NOT GIVEN\*\* \|$/);
      expect(row('5')).toMatch(/\*\*NOT GIVEN\*\* \|$/);
    }
  });

  it('G.10 records the owner as native speaker, orator and qualified Marathi reviewer, not as a formally qualified educator', () => {
    expect(g10).toMatch(
      /native Marathi speaker from Maharashtra, a good Marathi orator and a qualified Marathi reviewer/,
    );
    expect(g10).toMatch(/\*\*not\*\* described as a formally qualified Marathi educator/);
    expect(pkg).not.toMatch(/owner is a (formally )?qualified (Marathi )?(language )?educator/i);
  });

  it('G.10 lists the owner authority and removes mandatory external educator approval, keeping specialist consultation for specialised questions only', () => {
    for (const area of [
      'spoken Marathi naturalness and delivery',
      'grammar, spelling and orthography',
      'Marathi terminology and language correctness',
      'pronunciation and articulation',
      'age-appropriate Marathi wording and expressions',
      "educational-language suitability within the owner's qualification",
    ])
      expect(g10).toContain(area);
    expect(g10).toMatch(/Mandatory external Marathi educator approval is removed/);
    expect(g10).toMatch(
      /A \*\*specialist is consulted only\*\* for a genuinely specialised curriculum, pedagogy or phonetics question/,
    );
    expect(g10).toMatch(/may also decide the alphabet letter-sound convention \(D2, letters deferred\)/);
    expect(g10).toMatch(/no D2 decision is made/);
  });

  it('G.10 preserves every existing owner approval, resets nothing, and keeps the added-areas confirmation, production authorisation and recording approval closed', () => {
    expect(g10).toMatch(
      /28 of 28 clips and the five proposed question lines\) are \*\*preserved exactly as given\*\*/,
    );
    expect(g10).toMatch(/not extended\*\* to the added areas/);
    expect(g10).toMatch(/nothing was reset and no wording changed/);
    expect(g10).toMatch(/NOT yet given\*\* and is a \*\*prerequisite for recording approval\*\*/);
    expect(g10).toMatch(/\*\*production authorisation\*\* \(not given\)/);
    expect(g10).toMatch(/\*\*recording approval\*\* \(not given\)/);
    expect(g10).toMatch(
      /O3 \(the intonation and pause design\) stays open until actual recordings are heard/,
    );
    expect(g10).toMatch(
      /"not required for this pilot" as an external review, with no owner approval claimed/,
    );
  });

  it('the former educator items E1 to E6 are owner items settled by O7 (no external approval claimed), and O7 is DONE', () => {
    const g8 = pkg.slice(pkg.indexOf('### G.8'), pkg.indexOf('### G.9'));
    expect(g8).toMatch(/moved to the owner by decision A106/);
    for (const e of ['E1', 'E2', 'E3', 'E4', 'E5', 'E6']) {
      const row = g8.split('\n').find((l) => l.startsWith(`| ${e} |`))!;
      expect(row).toBeDefined();
      expect(row).not.toMatch(/DONE|approved/i);
    }
    expect(g8.split('\n').find((l) => l.startsWith('| O7 |'))).toMatch(/DONE \(A108, G\.11\)/);
    expect(g8).toMatch(/the owner's confirmation was given in O7, decision A108, 2026-12-10/);
  });

  it('all 28 owner language approvals and the nine question-level owner ticks are intact', () => {
    const lines = pkg.split('\n');
    expect(lines.filter((l) => /^\| Owner \(final confirmation\) \|.*\[x\]/.test(l))).toHaveLength(9);
    expect(pkg.slice(pkg.indexOf('### G.9'))).toMatch(/28 of 28 clips/);
    expect(
      lines
        .filter((l) => /^\| External specialist \(optional; not required\) \|/.test(l))
        .every((l) => !/\[[xX]\]/.test(l)),
    ).toBe(true);
  });
});

describe('review package: O7 confirmation recorded (revision 9, decision A108)', () => {
  const g11 = pkg.slice(pkg.indexOf('### G.11'));

  it('G.11 records Approve on all 33 rows in all five areas, no revisions, the attention rows approved as written', () => {
    expect(g11).toMatch(/approved all 33 rows in all five areas, with no revisions and no corrections/);
    expect(g11).toMatch(/\(2, 7, 19, 24, 25, P1, P2, P4, P5\) were approved \*\*as written\*\*/);
    for (const area of [
      'grammar and sentence construction',
      'spelling and orthography',
      'Marathi terminology and word choice',
      'age-appropriate language for ages 2 to 8',
      'educational-language suitability',
    ])
      expect(g11).toContain(area);
    expect(g11).toMatch(/owner then confirmed the consolidated decisions and authorised recording them/);
  });

  it('G.11 keeps every other gate closed and every earlier approval intact', () => {
    expect(g11).toMatch(/Gate 2[^.]*is \*\*given\*\*/);
    expect(g11).toMatch(/it does not give recording approval/);
    expect(g11).toMatch(
      /\*\*production authorisation\*\* \(not given\), \*\*recording approval\*\* \(not given; no recording exists\)/,
    );
    expect(g11).toMatch(
      /O3 \(the intonation and pause design\) stays open until actual recordings are heard/,
    );
    expect(g11).toMatch(/Q11\.3 stays NOT YET/);
    expect(g11).toMatch(/outside the manifest\*\* \(28 pilot clips, 153 planned assets, 0 approved\)/);
    expect(g11).toMatch(/nothing was reset/);
    expect(g11).toMatch(/No ElevenLabs audio|no ElevenLabs audio/i);
  });
});
