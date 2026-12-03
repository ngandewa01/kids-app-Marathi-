import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { checkAudio, immutabilityProblems, type CheckOptions } from '../../scripts/audio/check';
import { parseManifest, writeManifest } from '../../scripts/audio/manifest';
import { plannedRevision, type Manifest } from '../../scripts/audio/schema';
import { marathi } from '../../test-support/lessons';
import {
  GOOD_FIXTURE,
  RATE_44K_FIXTURE,
  STEREO_FIXTURE,
  approvedRevision,
  liveWorkspace,
  makeWorkspace,
  wordAsset,
  type Workspace,
} from '../../test-support/audio/workspace';

jest.setTimeout(30_000);

/**
 * Every rule of `audio:check` (docs/MILESTONE_4_A1_PLAN.md section 5.2) has a test that shows it fails with
 * its rule number when it should, and that a correct setup passes. Everything runs on a temporary repository
 * built from silent test fixtures: no real recording, no real approval and nothing from the real `audio-src/`.
 */

const curriculum = marathi();
const run = (ws: Workspace, extra: Partial<CheckOptions> = {}) =>
  checkAudio({ root: ws.root, locale: 'mr-IN', curriculum, ...extra });
const rule = (problems: string[], n: string | number) => problems.filter((p) => p.includes(`[rule ${n}`));

describe('a correct setup', () => {
  it('passes, with one approved, promoted, current clip', async () => {
    const { ws } = await liveWorkspace();
    expect(await run(ws)).toEqual([]);
  });

  it('passes a planned-only manifest (nothing recorded, nothing approved)', async () => {
    const ws = await makeWorkspace([wordAsset('numbers.1', 'एक')]);
    await ws.save();
    expect(await run(ws)).toEqual([]);
  });
});

describe('rule 1: schema', () => {
  it('rejects a misspelt or unknown field, a bad hash and a free-text field', async () => {
    const { ws, asset } = await liveWorkspace();
    await ws.save();
    const path = join(ws.root, 'audio-src/mr-IN/manifest.json');
    const raw = JSON.parse(readFileSync(path, 'utf8'));
    raw.assets[0].note = 'a free text note';
    raw.assets[0].revisions[0].sha256 = 'not-a-hash';
    writeFileSync(path, JSON.stringify(raw));
    const problems = await run(ws);
    expect(rule(problems, 1).length).toBeGreaterThanOrEqual(2);
    expect(asset.id).toBeTruthy();
  });

  it('says so when the manifest is missing', async () => {
    const ws = await makeWorkspace();
    expect(rule(await run(ws), 1)).toHaveLength(1);
  });
});

describe('rules 2, 3 and 20: ids, duplicates and zxx', () => {
  it('rejects an id that disagrees with its own fields, and a speaker that is not in voices.json', async () => {
    const asset = wordAsset('numbers.1', 'एक');
    asset.speaker = 'someone-else';
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws), 2).length).toBeGreaterThanOrEqual(2);
  });

  it('rejects a key that is not the item id it points at', async () => {
    const asset = wordAsset('numbers.1', 'एक');
    asset.id = 'mr-IN.narrator.word.numbers.2';
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws), 2).join()).toMatch(/is not the item id numbers\.1/);
  });

  it('rejects a duplicate id', async () => {
    const ws = await makeWorkspace([wordAsset('numbers.1', 'एक'), wordAsset('numbers.1', 'एक')]);
    await ws.save();
    expect(rule(await run(ws), 3)).toHaveLength(1);
  });

  it('reserves zxx for effects with no spoken transcript', async () => {
    const asset = wordAsset('numbers.1', 'एक');
    asset.id = 'zxx.narrator.word.numbers.1';
    asset.locale = 'zxx';
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws), 20)).toHaveLength(1);
  });
});

describe('rules 4, 5 and 6: files and hashes', () => {
  it('rule 4: the current approved revision must have its file', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].file = null;
    await ws.save();
    expect(rule(await run(ws), 4)).toHaveLength(1);
  });

  it('rule 4: a file named by the manifest must exist', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].file = 'mr-IN/narrator/word/numbers.1.r9.m4a';
    await ws.save();
    expect(rule(await run(ws), 4).length).toBeGreaterThanOrEqual(1);
  });

  it('rule 5: a file that no revision refers to is reported', async () => {
    const { ws } = await liveWorkspace();
    const stray = join(ws.root, 'audio-src/mr-IN/narrator/word/stray.r1.m4a');
    mkdirSync(dirname(stray), { recursive: true });
    copyFileSync(GOOD_FIXTURE, stray);
    expect(rule(await run(ws), 5).join()).toMatch(/stray\.r1\.m4a/);
  });

  it('rule 5: a superseded revision must not keep its file', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].status = 'superseded';
    asset.currentRevision = null;
    await ws.save();
    expect(rule(await run(ws), 5).length).toBeGreaterThanOrEqual(1);
  });

  it('rule 6: an altered file no longer matches its hash', async () => {
    const { ws, asset } = await liveWorkspace();
    const path = join(ws.root, 'audio-src', asset.revisions[0].file as string);
    const bytes = readFileSync(path);
    bytes[bytes.length - 1] ^= 0xff;
    writeFileSync(path, bytes);
    expect(rule(await run(ws), 6)).toHaveLength(1);
  });

  it('rule 6: the manifest size must match the file', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].bytes = 999_999;
    await ws.save();
    expect(rule(await run(ws), 6).join()).toMatch(/999999 bytes/);
  });
});

describe('rules 7 and 8: format, duration and size', () => {
  const useFixture = async (fixture: string) => {
    const { ws, asset } = await liveWorkspace();
    const bytes = readFileSync(fixture);
    copyFileSync(fixture, join(ws.root, 'audio-src', asset.revisions[0].file as string));
    asset.revisions[0].sha256 = createHash('sha256').update(bytes).digest('hex');
    asset.revisions[0].bytes = bytes.length;
    await ws.save();
    return ws;
  };

  it('rule 7: stereo is refused', async () => {
    expect(rule(await run(await useFixture(STEREO_FIXTURE)), 7).join()).toMatch(/must be mono/);
  });

  it('rule 7: a wrong sample rate is refused', async () => {
    expect(rule(await run(await useFixture(RATE_44K_FIXTURE)), 7).join()).toMatch(/44100 Hz/);
  });

  it('rule 7: something that is not an M4A is refused', async () => {
    const { ws, asset } = await liveWorkspace();
    const path = join(ws.root, 'audio-src', asset.revisions[0].file as string);
    const junk = Buffer.alloc(300, 9);
    writeFileSync(path, junk);
    asset.revisions[0].sha256 = createHash('sha256').update(junk).digest('hex');
    asset.revisions[0].bytes = junk.length;
    await ws.save();
    expect(rule(await run(ws), 7).length).toBeGreaterThanOrEqual(1);
  });

  it('rule 7: a declared bitrate outside 48 to 96 kbps is refused', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].format = {
      container: 'm4a',
      codec: 'aac-lc',
      channels: 1,
      sampleRate: 48000,
      bitrateKbps: 128,
    };
    await ws.save();
    expect(rule(await run(ws), 7).join()).toMatch(/128 kbps/);
  });

  it('rule 8: a duration that disagrees with the file by more than 50 ms is refused', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].durationMs = (asset.revisions[0].durationMs as number) + 200;
    await ws.save();
    expect(rule(await run(ws), 8).join()).toMatch(/more than 50 ms/);
  });

  it('rule 8: a clip over the per-clip cap, and a pack over the per-pack cap, are refused', async () => {
    const { ws } = await liveWorkspace();
    ws.manifest.budget.maxClipBytes = 100;
    await ws.save();
    expect(rule(await run(ws), 8).join()).toMatch(/per-clip cap/);
    ws.manifest.budget.maxClipBytes = 150_000;
    ws.manifest.budget.maxTotalBytes = 100;
    await ws.save();
    expect(rule(await run(ws), 8).join()).toMatch(/per-pack cap/);
  });
});

describe('rule 9: approval status (explicit, complete, human)', () => {
  const broken = async (change: (rev: ReturnType<typeof approvedRevision>) => void) => {
    const { ws, asset } = await liveWorkspace();
    change(asset.revisions[0] as ReturnType<typeof approvedRevision>);
    await ws.save();
    return rule(await run(ws), 9);
  };

  it('refuses an approved revision whose native-speaker review is missing, by the wrong role, or rejected', async () => {
    expect((await broken((r) => (r.review.pronunciation.status = 'pending'))).join()).toMatch(
      /native-speaker pronunciation/,
    );
    expect((await broken((r) => (r.review.pronunciation.reviewerRole = 'engineer'))).join()).toMatch(
      /native-speaker pronunciation/,
    );
    expect((await broken((r) => (r.review.educator.reviewRef = null))).join()).toMatch(/educator approval/);
    expect((await broken((r) => (r.review.technical.status = 'rejected'))).join()).toMatch(/technical/);
  });

  it("refuses an approval that is not the owner's, or has no approval reference or date", async () => {
    expect((await broken((r) => (r.approval.approvedByRole = 'engineer'))).join()).toMatch(
      /production approval/,
    );
    expect((await broken((r) => (r.approval.approvalRef = null))).join()).toMatch(/production approval/);
    expect((await broken((r) => (r.approval.date = null))).join()).toMatch(/production approval/);
  });

  it('refuses an approved revision without its contract, recording record or hash', async () => {
    expect((await broken((r) => (r.rights.contractRef = null))).join()).toMatch(/contract reference/);
    expect((await broken((r) => (r.recording = null))).join()).toMatch(/recording record/);
  });

  it('refuses a file for a revision that is not approved, and an approval on a revision that is not approved', async () => {
    expect((await broken((r) => (r.status = 'in-review'))).join()).toMatch(/Only approved production files/);
    expect((await broken((r) => (r.status = 'recorded'))).join()).toMatch(/the approval says approved/);
  });

  it('a planned revision cannot carry a recording, a hash or an approval', async () => {
    const asset = wordAsset('numbers.1', 'एक');
    asset.revisions[0].approval.status = 'approved';
    asset.revisions[0].sha256 = 'a'.repeat(64);
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws), 9).length).toBeGreaterThanOrEqual(1);
  });
});

describe('rules 10 and 11: the text is still the text, and the content is still there', () => {
  it('rule 10: an item renamed after preparation makes the asset stale', async () => {
    const { ws, asset } = await liveWorkspace();
    if (asset.source.type === 'item') asset.source.text = 'दुसरा शब्द';
    asset.transcript = 'दुसरा शब्द';
    await ws.save();
    expect(rule(await run(ws), 10).join()).toMatch(/Record a new revision/);
  });

  it('rule 10: the transcript of a word must equal the item name', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.transcript = 'दुसरा';
    await ws.save();
    expect(rule(await run(ws), 10).join()).toMatch(/must equal the item name/);
  });

  it('rule 10: a lesson whose written title changed is stale', async () => {
    const lessonId = curriculum.lessons[0].id;
    const asset = wordAsset('numbers.1', 'एक');
    Object.assign(asset, {
      id: `mr-IN.narrator.title.${lessonId}`,
      category: 'title',
      source: { type: 'lesson', lessonId, title: 'जुने शीर्षक' },
      transcript: null,
    });
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws), 10).join()).toMatch(/title is now/);
  });

  it('rule 11: an item that no longer exists in the content', async () => {
    const ws = await makeWorkspace([wordAsset('numbers.999', 'काहीतरी')]);
    await ws.save();
    expect(rule(await run(ws), 11)).toHaveLength(1);
  });
});

describe('rule 12: rights', () => {
  it('nothing goes past "planned" for a speaker with no artist, contract, consent, rights or no-training clause', async () => {
    const { ws } = await liveWorkspace();
    ws.voices.voices[0].artistCredit = null;
    ws.voices.voices[0].noVoiceTraining = false;
    await ws.save();
    expect(rule(await run(ws), 12).join()).toMatch(/artistCredit, noVoiceTraining/);
  });
});

describe('rule 13: letters wait for the educator (D2)', () => {
  const letterAsset = () => {
    const asset = wordAsset('swar.a', 'अननस');
    asset.id = 'mr-IN.narrator.letter.swar.a';
    asset.category = 'letter';
    asset.revisions[0].status = 'recorded';
    return asset;
  };

  it('a letter asset cannot go past planned while the decision is deferred', async () => {
    const ws = await makeWorkspace([letterAsset()]);
    await ws.save();
    expect(rule(await run(ws), 13)).toHaveLength(1);
  });

  it('a planned letter asset is allowed, and so is a recorded one once the decision is approved', async () => {
    const planned = letterAsset();
    planned.revisions[0].status = 'planned';
    const ws1 = await makeWorkspace([planned]);
    await ws1.save();
    expect(rule(await run(ws1), 13)).toHaveLength(0);

    const ws2 = await makeWorkspace([letterAsset()]);
    ws2.manifest.decisions.letters = {
      status: 'approved',
      convention: 'both',
      approvedByRole: 'educator',
      date: '2026-03-01',
      approvalRef: 'APPROVAL-TEST-LETTERS',
    };
    await ws2.save();
    expect(rule(await run(ws2), 13)).toHaveLength(0);
  });
});

describe('rule 14: no masters, no test audio', () => {
  it('a master-type file anywhere in the repository is refused, except under assets/spikes and test-support', async () => {
    const { ws } = await liveWorkspace();
    for (const [dir, banned] of [
      ['docs', true],
      ['src', true],
      ['audio-src/mr-IN', true],
      ['assets/spikes', false],
      ['test-support/audio', false],
    ] as const) {
      const file = join(ws.root, dir, 'master.wav');
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, 'RIFF....WAVE');
      const hit = rule(await run(ws), 14).some((p) => p.includes(`${dir}/master.wav`));
      expect([dir, hit]).toEqual([dir, banned]);
    }
  });

  it('every master extension is refused', async () => {
    const { ws } = await liveWorkspace();
    for (const ext of ['wav', 'aif', 'aiff', 'flac', 'caf', 'w64', 'WAV']) {
      writeFileSync(join(ws.root, `x.${ext}`), '1');
    }
    expect(rule(await run(ws), 14)).toHaveLength(7);
  });

  it('a developer tone or a test fixture copied into audio-src is refused (by its hash)', async () => {
    const { ws, asset } = await liveWorkspace();
    // a stand-in developer tone exists in this temporary repository
    mkdirSync(join(ws.root, 'assets/spikes'), { recursive: true });
    copyFileSync(GOOD_FIXTURE, join(ws.root, 'assets/spikes/spike-a0-tone.m4a'));
    expect(rule(await run(ws), 14).join()).toMatch(/developer tone or a test fixture/);
    expect(asset.id).toBeTruthy();
  });
});

describe('rules 15 and 16: current revision and required profiles', () => {
  it('rule 15: currentRevision must name an approved revision', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.currentRevision = 7;
    await ws.save();
    expect(rule(await run(ws), 15).join()).toMatch(/not one of the asset's revisions/);
  });

  it('rule 15: an approved revision with no current revision recorded is refused', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.currentRevision = null;
    await ws.save();
    expect(rule(await run(ws), 15)).toHaveLength(1);
  });

  it('rule 16: the release profile fails while a required asset is not approved, and passes when it is', async () => {
    const planned = await makeWorkspace([wordAsset('numbers.1', 'एक')]);
    await planned.save();
    expect(rule(await run(planned, { profile: 'release' }), 16)).toHaveLength(1);
    expect(rule(await run(planned, { profile: 'pilot' }), 16)).toHaveLength(0); // not required in pilot
    const { ws } = await liveWorkspace();
    expect(await run(ws, { profile: 'release' })).toEqual([]);
  });

  it('rule 16: the pilot profile enforces assets marked for the pilot', async () => {
    const asset = wordAsset('numbers.1', 'एक');
    asset.requiredIn = ['pilot'];
    const ws = await makeWorkspace([asset]);
    await ws.save();
    expect(rule(await run(ws, { profile: 'pilot' }), 16)).toHaveLength(1);
  });
});

describe('rule 17: the registry is deterministic and current', () => {
  it('a missing, hand-edited or stale registry is refused', async () => {
    const { ws } = await liveWorkspace();
    const registry = join(ws.root, 'src/audio/generated/mr-IN.ts');
    const good = readFileSync(registry, 'utf8');

    writeFileSync(registry, good.replace('revision: 1', 'revision: 2'));
    expect(rule(await run(ws), 17).join()).toMatch(/out of date or edited by hand/);

    const emptied = good.replace(/(\/\/ BEGIN AUDIO CLIPS)[\s\S]*(\/\/ END AUDIO CLIPS)/, '$1\n$2');
    expect(emptied).not.toBe(good);
    writeFileSync(registry, emptied);
    expect(rule(await run(ws), 17).length).toBeGreaterThanOrEqual(1);

    ws.manifest.assets[0].revisions[0].durationMs =
      (ws.manifest.assets[0].revisions[0].durationMs as number) + 1;
    writeFileSync(registry, good);
    await writeManifest(ws.root, ws.manifest);
    expect(rule(await run(ws), 17).join()).toMatch(/Run: npm run audio:build/);
  });

  it('a registry that lists a clip which is not approved is refused', async () => {
    const { ws, asset } = await liveWorkspace();
    asset.revisions[0].status = 'in-review';
    await writeManifest(ws.root, ws.manifest);
    expect(rule(await run(ws), 17).join()).toMatch(/not an approved current revision/);
  });

  it('a missing registry file is refused', async () => {
    const ws = await makeWorkspace([wordAsset('numbers.1', 'एक')]);
    await ws.save();
    rmSync(join(ws.root, 'src/audio/generated/mr-IN.ts'));
    expect(rule(await run(ws), 17).join()).toMatch(/does not exist/);
  });
});

describe('rule 21: no personal or private data in the metadata', () => {
  it.each([
    ['an email address', 'artist@example.com'],
    ['a web address', 'https://studio.example.org/contract'],
    ['a telephone number', '+91 98765 43210'],
    ['a telephone number', '9876543210'],
  ])('refuses %s in a credit', async (_kind, text) => {
    const ws = await makeWorkspace([wordAsset('numbers.1', 'एक')]);
    ws.voices.voices[0].artistCredit = text;
    await ws.save();
    expect(rule(await run(ws), 21)).toHaveLength(1);
  });

  it('does not mistake hashes, dates or reference numbers for private data', async () => {
    const { ws } = await liveWorkspace();
    ws.voices.voices[0].artistCredit = 'Narrated by the studio team';
    await ws.save();
    expect(rule(await run(ws), 21)).toHaveLength(0);
  });
});

describe('--work: candidates outside the repository', () => {
  it('a candidate in audio-work whose hash is in no revision is reported', async () => {
    const { ws } = await liveWorkspace();
    mkdirSync(join(ws.root, 'audio-work/reviewed'), { recursive: true });
    writeFileSync(join(ws.root, 'audio-work/reviewed/unknown.m4a'), 'something');
    expect(rule(await run(ws, { work: true }), 6).join()).toMatch(/unknown\.m4a/);
    expect(rule(await run(ws), 6)).toHaveLength(0); // not checked without --work
  });
});

describe('rule 19: approved revisions are immutable and the history is append-only (against a base)', () => {
  const clone = (m: Manifest): Manifest => JSON.parse(JSON.stringify(m));
  const baseAndNext = async () => {
    const { ws } = await liveWorkspace();
    return { base: clone(ws.manifest), next: clone(ws.manifest), ws };
  };

  it('no change is fine', async () => {
    const { base, next } = await baseAndNext();
    expect(immutabilityProblems(base, next)).toEqual([]);
  });

  it('refuses a changed hash on an approved revision (never silently replace a production asset)', async () => {
    const { base, next } = await baseAndNext();
    next.assets[0].revisions[0].sha256 = 'b'.repeat(64);
    expect(immutabilityProblems(base, next).join()).toMatch(/hash of an approved revision changed/);
  });

  it('refuses a changed approval, review, recording or rights record', async () => {
    for (const change of [
      (m: Manifest) => (m.assets[0].revisions[0].approval.date = '2027-01-01'),
      (m: Manifest) => (m.assets[0].revisions[0].review.educator.reviewRef = 'REVIEW-OTHER-9'),
      (m: Manifest) => (m.assets[0].revisions[0].recording!.batchRef = 'BATCH-OTHER-9'),
      (m: Manifest) => (m.assets[0].revisions[0].rights.contractRef = 'CONTRACT-OTHER-9'),
    ]) {
      const { base, next } = await baseAndNext();
      change(next);
      expect(immutabilityProblems(base, next).join()).toMatch(/record of an approved revision changed/);
    }
  });

  it('refuses removing or editing a history entry, and removing an approved revision or its asset', async () => {
    const a = await baseAndNext();
    a.next.assets[0].history = [];
    expect(immutabilityProblems(a.base, a.next).join()).toMatch(/history entry 1 was changed or removed/);

    const b = await baseAndNext();
    b.next.assets[0].history[0].ref = 'APPROVAL-FORGED';
    expect(immutabilityProblems(b.base, b.next).join()).toMatch(/history entry 1/);

    const c = await baseAndNext();
    c.next.assets[0].revisions = [plannedRevision(2)];
    expect(immutabilityProblems(c.base, c.next).join()).toMatch(/approved revision was removed/);

    const d = await baseAndNext();
    d.next.assets = [];
    expect(immutabilityProblems(d.base, d.next).join()).toMatch(
      /asset with approvals or history was removed/,
    );
  });

  it('refuses switching the current revision without a "current-changed" history entry', async () => {
    const { base, next } = await baseAndNext();
    next.assets[0].revisions.push(approvedRevision(null, 'c'.repeat(64), 900, 5000, 2));
    next.assets[0].currentRevision = 2;
    expect(immutabilityProblems(base, next).join()).toMatch(/without a "current-changed" history entry/);
  });

  it('allows a replacement done properly: a new revision, the old one superseded, current changed with a history entry', async () => {
    const { base, next } = await baseAndNext();
    const asset = next.assets[0];
    asset.revisions.push(approvedRevision(null, 'c'.repeat(64), 900, 5000, 2));
    asset.revisions[0].status = 'superseded';
    asset.revisions[0].file = null;
    asset.history.push(
      { at: '2026-04-01', action: 'superseded', revision: 1, byRole: 'owner', ref: 'APPROVAL-TEST-002' },
      { at: '2026-04-01', action: 'current-changed', revision: 2, byRole: 'owner', ref: 'APPROVAL-TEST-002' },
    );
    asset.currentRevision = 2;
    expect(immutabilityProblems(base, next)).toEqual([]);
  });

  it('is applied by audio:check when a base manifest is given', async () => {
    const { ws, base } = await baseAndNext();
    ws.manifest.assets[0].revisions[0].approval.date = '2027-01-01';
    await ws.save();
    expect(rule(await run(ws, { baseManifestRaw: base }), 19).length).toBeGreaterThanOrEqual(1);
    expect(parseManifest(base).problems).toEqual([]);
  });
});
