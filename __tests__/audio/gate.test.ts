import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkAudio } from '../../scripts/audio/check';
import { manifestAtRef, profileForBuild } from '../../scripts/audio/cli';
import { marathi } from '../../test-support/lessons';
import { liveWorkspace, makeWorkspace, wordAsset } from '../../test-support/audio/workspace';

jest.setTimeout(30_000);
const curriculum = marathi();
const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', ['-c', 'user.email=t@example.test', '-c', 'user.name=t', ...args], {
    cwd,
    encoding: 'utf8',
  });

describe('which builds need approved audio', () => {
  it('ordinary, CI, development and preview builds need none', () => {
    expect(profileForBuild({})).toBeNull();
    expect(profileForBuild({ EAS_BUILD_PROFILE: 'development' })).toBeNull();
    expect(profileForBuild({ EAS_BUILD_PROFILE: 'preview' })).toBeNull();
    expect(profileForBuild({ AUDIO_PROFILE: 'none' })).toBeNull();
  });
  it('a production build requires the release profile, and nothing can switch that down', () => {
    expect(profileForBuild({ EAS_BUILD_PROFILE: 'production' })).toBe('release');
    expect(profileForBuild({ EAS_BUILD_PROFILE: 'production', AUDIO_PROFILE: 'none' })).toBe('release');
    expect(profileForBuild({ EAS_BUILD_PROFILE: 'production', AUDIO_PROFILE: 'pilot' })).toBe('release');
  });
  it('an explicit profile is honoured and a misspelt one is an error', () => {
    expect(profileForBuild({ AUDIO_PROFILE: 'pilot' })).toBe('pilot');
    expect(profileForBuild({ AUDIO_PROFILE: 'release' })).toBe('release');
    expect(() => profileForBuild({ AUDIO_PROFILE: 'relese' })).toThrow(/must be none, pilot or release/);
  });
  it('the release profile fails while a required asset is unapproved or invalid, and passes only when all are approved and valid', async () => {
    const planned = await makeWorkspace([wordAsset('numbers.1', 'एक')]);
    await planned.save();
    const run = (ws: { root: string }) =>
      checkAudio({ root: ws.root, locale: 'mr-IN', curriculum, profile: 'release' });
    expect((await run(planned)).join()).toMatch(/rule 16/);
    const { ws, asset } = await liveWorkspace();
    expect(await run(ws)).toEqual([]);
    asset.revisions[0].sha256 = 'f'.repeat(64); // invalid: altered hash
    await ws.save();
    expect((await run(ws)).join()).toMatch(/rule 6/);
  });
});

describe('the immutability check against git (end to end, fail closed)', () => {
  const setup = async () => {
    const { ws } = await liveWorkspace();
    git(ws.root, 'init', '-q', '-b', 'main');
    git(ws.root, 'add', '-A');
    git(ws.root, 'commit', '-q', '-m', 'approved clip');
    return ws;
  };
  const run = async (ws: { root: string }, base: string) =>
    checkAudio({
      root: ws.root,
      locale: 'mr-IN',
      curriculum,
      baseManifestRaw: manifestAtRef(base, 'mr-IN', ws.root),
    });

  it('passes when nothing changed, and catches rewritten approval and removed history', async () => {
    const ws = await setup();
    expect(await run(ws, 'HEAD')).toEqual([]);
    const path = join(ws.root, 'audio-src/mr-IN/manifest.json');
    const original = readFileSync(path, 'utf8');

    const edited = JSON.parse(original);
    edited.assets[0].revisions[0].approval.approvalRef = 'APPROVAL-FORGED-9';
    writeFileSync(path, JSON.stringify(edited));
    expect((await run(ws, 'HEAD')).join()).toMatch(/rule 19/);

    const wiped = JSON.parse(original);
    wiped.assets[0].history = [];
    writeFileSync(path, JSON.stringify(wiped));
    expect((await run(ws, 'HEAD')).join()).toMatch(/history entry 1/);
  });

  it('catches a silently replaced approved file even when the manifest is updated to match', async () => {
    const ws = await setup();
    const manifestPath = join(ws.root, 'audio-src/mr-IN/manifest.json');
    const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
    const other = readFileSync(join(process.cwd(), 'test-support/audio/quiet-noise-aac-mono-48k.m4a'));
    writeFileSync(join(ws.root, 'audio-src', m.assets[0].revisions[0].file), other);

    m.assets[0].revisions[0].sha256 = createHash('sha256').update(other).digest('hex');
    m.assets[0].revisions[0].bytes = other.length;
    writeFileSync(manifestPath, JSON.stringify(m));
    expect((await run(ws, 'HEAD')).join()).toMatch(/hash of an approved revision changed/);
  });

  it('an unknown base commit is an error, never a silent skip', async () => {
    const ws = await setup();
    expect(() => manifestAtRef('1234567890abcdef1234567890abcdef12345678', 'mr-IN', ws.root)).toThrow(
      /not in this clone/,
    );
  });

  it('no ref, or an all-zero ref (a new branch), compares with nothing', async () => {
    const ws = await setup();
    expect(manifestAtRef(undefined, 'mr-IN', ws.root)).toBeNull();
    expect(manifestAtRef('', 'mr-IN', ws.root)).toBeNull();
    expect(manifestAtRef('0'.repeat(40), 'mr-IN', ws.root)).toBeNull();
  });

  it('uses the merge base, so approvals added on the base branch since this branch started are not "removed"', async () => {
    const ws = await setup();
    git(ws.root, 'checkout', '-q', '-b', 'feature');
    git(ws.root, 'checkout', '-q', 'main');
    const path = join(ws.root, 'audio-src/mr-IN/manifest.json');
    const m = JSON.parse(readFileSync(path, 'utf8'));
    m.assets.push({ ...JSON.parse(JSON.stringify(m.assets[0])), id: 'mr-IN.narrator.word.numbers.2' });
    writeFileSync(path, JSON.stringify(m));
    git(ws.root, 'commit', '-q', '-am', 'main moves on');
    git(ws.root, 'checkout', '-q', 'feature');
    const base = manifestAtRef('main', 'mr-IN', ws.root) as { assets: unknown[] };
    expect(base.assets).toHaveLength(1); // the merge base, not the moved-on main
  });

  it('a manifest that did not exist at the base has nothing to compare with', async () => {
    const ws = await setup();
    git(ws.root, 'checkout', '-q', '--orphan', 'x');
    git(ws.root, 'rm', '-rfq', '.');
    writeFileSync(join(ws.root, 'a.txt'), 'x');
    git(ws.root, 'add', 'a.txt');
    git(ws.root, 'commit', '-q', '-m', 'empty');
    expect(manifestAtRef('x', 'mr-IN', ws.root)).toBeNull();
  });
});
