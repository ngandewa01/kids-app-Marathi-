import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { checkAudio, referenceAudioHashes } from '../../scripts/audio/check';
import { listFiles, sha256Hex } from '../../scripts/audio/files';
import { loadManifestFile, parseManifest } from '../../scripts/audio/manifest';
import { looksLikeAudio, packagedAudioProblems } from '../../scripts/audio/packaged';
import { PromoteError, missingApprovals, promoteCandidate } from '../../scripts/audio/promote';
import { audioPackVersion, parseRegistry, registryClips, renderRegistry } from '../../scripts/audio/registry';
import { coverageReport } from '../../scripts/audio/report';
import { emptyManifest, seedManifest } from '../../scripts/audio/seed';
import { marathi } from '../../test-support/lessons';
import {
  GOOD_FIXTURE,
  NOISE_FIXTURE,
  STEREO_FIXTURE,
  approvedRevision,
  liveWorkspace,
  makeWorkspace,
  wordAsset,
} from '../../test-support/audio/workspace';
import { readM4a } from '../../scripts/audio/m4a';

jest.setTimeout(30_000);
const curriculum = marathi();
const ROOT = process.cwd();

/** An asset whose revision 1 was approved by a person (recorded in the manifest) but not yet promoted. */
async function approvedNotPromoted() {
  const asset = wordAsset('numbers.1', 'एक');
  const ws = await makeWorkspace([asset]);
  const bytes = readFileSync(NOISE_FIXTURE);
  asset.revisions = [approvedRevision(null, sha256Hex(bytes), readM4a(bytes).durationMs, bytes.length)];
  asset.currentRevision = 1;
  asset.history = [
    { at: '2026-02-05', action: 'approved', revision: 1, byRole: 'owner', ref: 'APPROVAL-TEST-001' },
  ];
  await ws.save();
  const candidate = join(ws.root, 'audio-work', 'reviewed', 'numbers.1.m4a');
  mkdirSync(dirname(candidate), { recursive: true });
  copyFileSync(NOISE_FIXTURE, candidate);
  return { ws, asset, candidate };
}

describe('audio:promote never grants approval', () => {
  it('writes only the technical facts, copies the file, and leaves every approval field untouched', async () => {
    const { ws, candidate } = await approvedNotPromoted();
    const before = JSON.parse(JSON.stringify(parseManifest(loadManifestFile(ws.root, 'mr-IN')).manifest));
    const result = await promoteCandidate({
      root: ws.root,
      locale: 'mr-IN',
      assetId: 'mr-IN.narrator.word.numbers.1',
      revision: 1,
      candidatePath: candidate,
    });
    expect(result.written).toBe(true);
    expect(existsSync(join(ws.root, 'audio-src', result.file))).toBe(true);
    const after = parseManifest(loadManifestFile(ws.root, 'mr-IN')).manifest!;
    const [b, a] = [before.assets[0], after.assets[0]];
    // only file/format/durationMs/bytes may differ
    for (const key of ['status', 'review', 'approval', 'rights', 'recording', 'sha256', 'revision'] as const)
      expect(a.revisions[0][key]).toEqual(b.revisions[0][key]);
    expect(a.history).toEqual(b.history);
    expect(a.currentRevision).toBe(b.currentRevision);
    expect(a.revisions[0].file).toBe('mr-IN/narrator/word/numbers.1.r1.m4a');
    // and the repository now passes the full check, including the registry once rebuilt
    ws.manifest = after;
    await ws.save();
    expect(await checkAudio({ root: ws.root, locale: 'mr-IN', curriculum })).toEqual([]);
  });

  it('a dry run writes nothing', async () => {
    const { ws, candidate } = await approvedNotPromoted();
    const result = await promoteCandidate({
      root: ws.root,
      locale: 'mr-IN',
      assetId: 'mr-IN.narrator.word.numbers.1',
      revision: 1,
      candidatePath: candidate,
      dryRun: true,
    });
    expect(result.written).toBe(false);
    expect(existsSync(join(ws.root, 'audio-src', result.file))).toBe(false);
  });

  it('refuses a revision that is only planned, recorded or in review (no approval recorded)', async () => {
    for (const status of ['planned', 'recorded', 'in-review'] as const) {
      const asset = wordAsset('numbers.1', 'एक');
      asset.revisions[0].status = status;
      asset.revisions[0].sha256 = sha256Hex(readFileSync(GOOD_FIXTURE));
      const ws = await makeWorkspace([asset]);
      await ws.save();
      await expect(
        promoteCandidate({
          root: ws.root,
          locale: 'mr-IN',
          assetId: asset.id,
          revision: 1,
          candidatePath: GOOD_FIXTURE,
        }),
      ).rejects.toThrow(/promote never grants them/);
      // and the manifest was not changed
      expect(parseManifest(loadManifestFile(ws.root, 'mr-IN')).manifest!.assets[0].revisions[0].status).toBe(
        status,
      );
    }
  });

  it.each([
    ['technical', (r: ReturnType<typeof approvedRevision>) => (r.review.technical.status = 'pending')],
    [
      'pronunciation',
      (r: ReturnType<typeof approvedRevision>) => (r.review.pronunciation.status = 'pending'),
    ],
    ['educator', (r: ReturnType<typeof approvedRevision>) => (r.review.educator.status = 'pending')],
    ['owner approval', (r: ReturnType<typeof approvedRevision>) => (r.approval.approvedByRole = null)],
    ['contract', (r: ReturnType<typeof approvedRevision>) => (r.rights.contractRef = null)],
    ['recording', (r: ReturnType<typeof approvedRevision>) => (r.recording = null)],
  ])('refuses when the %s approval is missing', async (_name, change) => {
    const { ws, asset, candidate } = await approvedNotPromoted();
    change(asset.revisions[0] as ReturnType<typeof approvedRevision>);
    await ws.save();
    expect(missingApprovals(asset.revisions[0]).length).toBeGreaterThan(0);
    await expect(
      promoteCandidate({
        root: ws.root,
        locale: 'mr-IN',
        assetId: asset.id,
        revision: 1,
        candidatePath: candidate,
      }),
    ).rejects.toBeInstanceOf(PromoteError);
    expect(existsSync(join(ws.root, 'audio-src', 'mr-IN/narrator/word/numbers.1.r1.m4a'))).toBe(false);
  });

  it('refuses a file that is not the one that was reviewed (different hash)', async () => {
    const { ws, asset } = await approvedNotPromoted();
    await expect(
      promoteCandidate({
        root: ws.root,
        locale: 'mr-IN',
        assetId: asset.id,
        revision: 1,
        candidatePath: STEREO_FIXTURE,
      }),
    ).rejects.toThrow(/not the one that was reviewed/);
  });

  it('refuses to replace the file of a revision that already has one (approved revisions are immutable)', async () => {
    const { ws, asset } = await liveWorkspace();
    await expect(
      promoteCandidate({
        root: ws.root,
        locale: 'mr-IN',
        assetId: asset.id,
        revision: 1,
        candidatePath: GOOD_FIXTURE,
      }),
    ).rejects.toThrow(/immutable: add a new revision/);
  });

  it('refuses an unknown asset, an unknown revision and a missing candidate', async () => {
    const { ws, asset } = await approvedNotPromoted();
    const base = { root: ws.root, locale: 'mr-IN', candidatePath: GOOD_FIXTURE };
    await expect(
      promoteCandidate({ ...base, assetId: 'mr-IN.narrator.word.nope', revision: 1 }),
    ).rejects.toThrow(/unknown asset/);
    await expect(promoteCandidate({ ...base, assetId: asset.id, revision: 9 })).rejects.toThrow(
      /no revision 9/,
    );
    await expect(
      promoteCandidate({
        ...base,
        assetId: asset.id,
        revision: 1,
        candidatePath: join(ws.root, 'nothing.m4a'),
      }),
    ).rejects.toThrow(/not found/);
  });
});

describe('seeding is metadata-only and idempotent', () => {
  const seeded = seedManifest(emptyManifest('mr-IN'), curriculum).manifest;

  it('creates planned assets for item words and lesson titles, and nothing else', () => {
    expect(seeded.assets.length).toBe(curriculum.items.length + curriculum.lessons.length);
    for (const asset of seeded.assets) {
      expect(['word', 'title']).toContain(asset.category);
      expect(asset.speaker).toBe('narrator');
      expect(asset.currentRevision).toBeNull();
      expect(asset.history).toEqual([]);
      expect(asset.revisions).toHaveLength(1);
      const rev = asset.revisions[0];
      expect(rev.status).toBe('planned');
      expect(rev.file).toBeNull();
      expect(rev.sha256).toBeNull();
      expect(rev.durationMs).toBeNull();
      expect(rev.approval.status).toBe('pending');
      expect(rev.review.pronunciation.status).toBe('pending');
      expect(rev.review.educator.status).toBe('pending');
      expect(rev.rights.contractRef).toBeNull();
    }
  });

  it('adds no letter assets and no invented prompt wording (decision D2)', () => {
    expect(seeded.assets.some((a) => a.category === 'letter' || a.category === 'prompt')).toBe(false);
    expect(seeded.decisions.letters.status).toBe('deferred');
  });

  it('does not invent the spoken form of a title', () => {
    expect(seeded.assets.filter((a) => a.category === 'title').every((a) => a.transcript === null)).toBe(
      true,
    );
  });

  it('running it again changes nothing, and never alters or removes an existing asset', () => {
    const again = seedManifest(seeded, curriculum);
    expect(again.added).toBe(0);
    expect(again.manifest).toEqual(seeded);

    const edited = JSON.parse(JSON.stringify(seeded));
    edited.assets[0].requiredIn = ['pilot'];
    const kept = seedManifest(edited, curriculum);
    expect(kept.manifest.assets[0].requiredIn).toEqual(['pilot']);
  });

  it('seeds nothing for a manifest that already has everything, and a seeded manifest passes the full check', async () => {
    const ws = await makeWorkspace(seeded.assets);
    await ws.save();
    expect(await checkAudio({ root: ws.root, locale: 'mr-IN', curriculum })).toEqual([]);
    expect(existsSync(join(ws.root, 'audio-src/mr-IN/narrator/word/numbers.1.r1.m4a'))).toBe(false);
  });
});

describe('the registry', () => {
  it('lists only approved current revisions, sorted by id, and has no timestamp or machine path', async () => {
    const { ws } = await liveWorkspace();
    const registry = await renderRegistry(ws.manifest, join(ws.root, 'src/audio/generated/mr-IN.ts'));
    expect(registry).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    expect(registry).not.toContain(ws.root);
    expect(parseRegistry(registry).clips.map((c) => c.id)).toEqual(['mr-IN.narrator.word.numbers.1']);
  });

  it('is byte-identical when built twice, and does not depend on the order of the assets', async () => {
    const { ws } = await liveWorkspace();
    const second = wordAsset('numbers.2', 'दोन');
    second.revisions = [ws.addApprovedFile(second, 1)];
    second.currentRevision = 1;
    ws.manifest.assets.push(second);
    const file = join(ws.root, 'src/audio/generated/mr-IN.ts');
    const a = await renderRegistry(ws.manifest, file);
    const b = await renderRegistry(ws.manifest, file);
    const reversed = { ...ws.manifest, assets: [...ws.manifest.assets].reverse() };
    expect(b).toBe(a);
    expect(await renderRegistry(reversed, file)).toBe(a);
  });

  it('leaves out planned, in-review and unpromoted revisions', async () => {
    const { ws, asset } = await liveWorkspace();
    expect(registryClips(ws.manifest)).toHaveLength(1);
    asset.revisions[0].status = 'in-review';
    expect(registryClips(ws.manifest)).toHaveLength(0);
    asset.revisions[0].status = 'approved';
    asset.revisions[0].file = null;
    expect(registryClips(ws.manifest)).toHaveLength(0);
  });

  it('the pack version changes when a clip, a revision or a hash changes, and not otherwise', () => {
    const base = [{ id: 'a', revision: 1, sha256: 'x' }];
    expect(audioPackVersion(base)).toBe(audioPackVersion([...base]));
    expect(audioPackVersion(base)).not.toBe(audioPackVersion([{ id: 'a', revision: 2, sha256: 'x' }]));
    expect(audioPackVersion(base)).not.toBe(audioPackVersion([{ id: 'a', revision: 1, sha256: 'y' }]));
    expect(audioPackVersion(base)).not.toBe(
      audioPackVersion([...base, { id: 'b', revision: 1, sha256: 'x' }]),
    );
  });
});

describe('the report', () => {
  it('counts what is planned, says letters are deferred, and does not claim readiness', () => {
    const seeded = seedManifest(emptyManifest('mr-IN'), curriculum).manifest;
    const text = coverageReport(seeded, curriculum).join('\n');
    expect(text).toMatch(/Audio coverage for mr-IN/);
    expect(text).toMatch(/Letters \(D2\): deferred/);
    expect(text).toMatch(/provisional/);
    expect(text).toMatch(/Approved audio: 0 bytes/);
    expect(coverageReport(seeded, curriculum)).toEqual(coverageReport(seeded, curriculum));
  });
});

describe('rule 18: the exported bundle', () => {
  const dist = async () => {
    const { ws } = await liveWorkspace();
    const assets = join(ws.root, 'dist', 'assets');
    mkdirSync(assets, { recursive: true });
    const text = readFileSync(join(ws.root, 'src/audio/generated/mr-IN.ts'), 'utf8');
    return { ws, assets, text };
  };
  const input = (distDir: string, text: string, extra = {}) => ({
    distDir,
    registryTexts: [text],
    referenceHashes: new Set<string>(),
    registryImportedByApp: false,
    ...extra,
  });

  it('recognises audio by its content, not by a file name', () => {
    expect(looksLikeAudio(readFileSync(GOOD_FIXTURE))).toBe(true);
    expect(looksLikeAudio(Buffer.from('RIFF....WAVEfmt '))).toBe(true);
    expect(looksLikeAudio(Buffer.from('{"json":true}'))).toBe(false);
    expect(looksLikeAudio(Buffer.from('\x89PNG\r\n\x1a\n........'))).toBe(false);
  });

  it('passes a bundle that holds nothing audible, or only registered clips', async () => {
    const { ws, assets, text } = await dist();
    writeFileSync(join(assets, 'abc123'), '{"not":"audio"}');
    expect(packagedAudioProblems(input(join(ws.root, 'dist'), text))).toEqual([]);
    copyFileSync(GOOD_FIXTURE, join(assets, 'renamed-by-metro'));
    expect(packagedAudioProblems(input(join(ws.root, 'dist'), text))).toEqual([]);
  });

  it('refuses an unregistered audio file, whatever it is called', async () => {
    const { ws, assets, text } = await dist();
    copyFileSync(STEREO_FIXTURE, join(assets, 'harmless-name.png'));
    expect(packagedAudioProblems(input(join(ws.root, 'dist'), text)).join()).toMatch(
      /registry does not list/,
    );
  });

  it('refuses a developer tone or test fixture in the bundle, even a registered-looking one', async () => {
    const { ws, assets, text } = await dist();
    copyFileSync(STEREO_FIXTURE, join(assets, 'tone'));
    const hashes = new Set([sha256Hex(readFileSync(STEREO_FIXTURE))]);
    expect(
      packagedAudioProblems(input(join(ws.root, 'dist'), text, { referenceHashes: hashes })).join(),
    ).toMatch(/developer tone or test fixture/);
  });

  it('requires registered clips to be bundled once the app imports the registry', async () => {
    const { ws, text } = await dist();
    expect(
      packagedAudioProblems(input(join(ws.root, 'dist'), text, { registryImportedByApp: true })).join(),
    ).toMatch(/missing from the bundle/);
  });

  it('the reference hashes cover the test fixtures and every developer tone in the real repository', () => {
    const hashes = referenceAudioHashes(ROOT);
    expect(hashes.has(sha256Hex(readFileSync(join(ROOT, GOOD_FIXTURE))))).toBe(true);
    expect(hashes.has(sha256Hex(readFileSync(join(ROOT, NOISE_FIXTURE))))).toBe(true);
    expect(hashes.size).toBeGreaterThanOrEqual(4);
  });
});

describe('the real repository', () => {
  const read = (...p: string[]) => readFileSync(join(ROOT, ...p), 'utf8');

  it('the committed manifest and voices pass every rule, with the real content', async () => {
    const problems = await checkAudio({ root: ROOT, locale: 'mr-IN', curriculum });
    expect(problems).toEqual([]);
  });

  it('nothing is approved, recorded or promoted yet: no recordings were invented', () => {
    const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;
    // item words and lesson titles from the content, plus the 17 planned prompts and Gajju lines of A3.2 (decision A95)
    expect(manifest.assets.length).toBe(curriculum.items.length + curriculum.lessons.length + 17);
    for (const asset of manifest.assets) {
      expect(
        asset.revisions.every((r) => r.status === 'planned' && r.file === null && r.sha256 === null),
      ).toBe(true);
      expect(asset.history).toEqual([]);
      expect(asset.currentRevision).toBeNull();
    }
    expect(manifest.decisions.letters.status).toBe('deferred');
    expect(
      listFiles(join(ROOT, 'audio-src')).filter((f) => /\.(m4a|wav|mp3|aac|caf|aiff?|flac)$/i.test(f)),
    ).toEqual([]);
  });

  it('the committed registry is empty and is exactly what the build produces', async () => {
    const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;
    const file = join(ROOT, 'src/audio/generated/mr-IN.ts');
    expect(await renderRegistry(manifest, file)).toBe(read('src/audio/generated/mr-IN.ts'));
    expect(parseRegistry(read('src/audio/generated/mr-IN.ts')).clips).toEqual([]);
  });

  it('seeding the real content again adds nothing', () => {
    const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;
    expect(seedManifest(manifest, curriculum).added).toBe(0);
  });

  it('no application code outside src/dev imports test support, the tools or the spike tones (developer audio never ships)', () => {
    // src/dev holds the A0 spike screens: they are reachable only in developer builds (see the bundle checks).
    const offenders = listFiles(join(ROOT, 'src'))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !f.startsWith('dev/'))
      .filter((f) => /test-support|scripts\/audio|audio-work|assets\/spikes|spike-a0/.test(read('src', f)));
    expect(offenders).toEqual([]);
  });

  it('audio-work is ignored by git', () => {
    expect(read('.gitignore')).toMatch(/^audio-work\/$/m);
  });
});
