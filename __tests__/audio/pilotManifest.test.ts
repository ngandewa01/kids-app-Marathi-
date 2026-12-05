import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkAudio } from '../../scripts/audio/check';
import { parseManifest } from '../../scripts/audio/manifest';
import {
  CORRECT_VARIANTS,
  FINISH_KEYS,
  RETRY_VARIANTS,
  clipIds,
  type PromptKey,
} from '../../src/features/lessons/lessonClips';
import { marathi } from '../../test-support/lessons';

/**
 * A3.2 (decision A95): the manifest lists the 28-clip pilot. Metadata only: nothing is recorded, nothing is approved.
 */
const ROOT = join(__dirname, '..', '..');
const raw = JSON.parse(readFileSync(join(ROOT, 'audio-src/mr-IN/manifest.json'), 'utf8')) as unknown;
const parsed = parseManifest(raw);
const manifest = parsed.manifest!;
const L = 'mr-IN';

const WORDS = ['numbers.1', 'numbers.2', 'numbers.3', 'numbers.4', 'numbers.5']
  .concat(['colors.red', 'colors.blue', 'colors.green', 'colors.yellow', 'colors.orange'])
  .map((k) => clipIds.word(L, k));
const TITLES = ['numbers-01', 'colors-01'].map((k) => clipIds.title(L, k));
const PROMPTS: PromptKey[] = [
  'welcome',
  'explore',
  'pick-name',
  'pick-picture-suffix',
  'review',
  'try-again',
];
const GAJJU = [
  ...CORRECT_VARIANTS.map((v) => `correct.${v}`),
  ...RETRY_VARIANTS.map((v) => `retry.${v}`),
  ...Object.values(FINISH_KEYS),
] as const;
const PILOT = [
  ...WORDS,
  ...TITLES,
  ...PROMPTS.map((k) => clipIds.prompt(L, k)),
  ...GAJJU.map((k) => clipIds.reaction(L, k as never)),
];
const HELD = `${L}.narrator.prompt.pick-answer`;
const byId = (id: string) => manifest.assets.find((a) => a.id === id)!;

describe('A3.2: the pilot manifest', () => {
  it('parses against the schema', () => {
    expect(parsed.problems).toEqual([]);
    expect(manifest).not.toBeNull();
  });

  it('has exactly 153 planned assets and none approved, with no file, hash or approval anywhere', () => {
    expect(manifest.assets).toHaveLength(153);
    for (const asset of manifest.assets) {
      expect(asset.currentRevision).toBeNull();
      expect(asset.history).toEqual([]);
      expect(asset.revisions).toHaveLength(1);
      const rev = asset.revisions[0];
      expect(rev.status).toBe('planned');
      expect([rev.file, rev.format, rev.durationMs, rev.bytes, rev.sha256, rev.recording]).toEqual([
        null,
        null,
        null,
        null,
        null,
        null,
      ]);
      expect(rev.approval.status).toBe('pending');
      expect(rev.rights.contractRef).toBeNull();
    }
  });

  it('the pilot is exactly 28 clips, and they are the ids the lesson mapping asks for', () => {
    expect(PILOT).toHaveLength(28);
    expect(new Set(PILOT).size).toBe(28);
    const required = manifest.assets.filter((a) => a.requiredIn.includes('pilot')).map((a) => a.id);
    expect([...required].sort()).toEqual([...PILOT].sort());
  });

  it('every pilot clip is also required for release', () => {
    for (const id of PILOT) expect(byId(id).requiredIn).toEqual(['pilot', 'release']);
  });

  it('pick-answer is held outside the pilot, and still required for release', () => {
    expect(byId(HELD).requiredIn).toEqual(['release']);
    expect(PILOT).not.toContain(HELD);
    const used = Object.values(clipIds).length; // the mapping has no pick-answer key (type PromptKey excludes it)
    expect(used).toBeGreaterThan(0);
    expect((PROMPTS as string[]).includes('pick-answer')).toBe(false);
  });

  it('the 17 new assets are prompts and reactions with no transcript (unapproved wording is not copied)', () => {
    const fresh = manifest.assets.filter((a) => a.category === 'prompt' || a.category === 'reaction');
    expect(fresh).toHaveLength(17);
    for (const asset of fresh) {
      expect(asset.transcript).toBeNull();
      expect(asset.source).toEqual({ type: 'free' });
      expect(asset.speaker).toBe(asset.category === 'prompt' ? 'narrator' : 'gajju');
    }
  });

  it('the 136 earlier assets differ from the seeded form only in requiredIn, and only on the 12 pilot ones', () => {
    const earlier = manifest.assets.filter((a) => a.category === 'word' || a.category === 'title');
    expect(earlier).toHaveLength(136);
    const marked = earlier.filter((a) => a.requiredIn.includes('pilot')).map((a) => a.id);
    expect([...marked].sort()).toEqual([...WORDS, ...TITLES].sort());
    for (const asset of earlier.filter((a) => !marked.includes(a.id)))
      expect(asset.requiredIn).toEqual(['release']);
  });

  it('passes every audio rule without a profile, and the pilot and release profiles fail only on unapproved assets', async () => {
    const curriculum = marathi();
    const base = { root: ROOT, locale: L, curriculum };
    expect(await checkAudio(base)).toEqual([]);
    const pilot = await checkAudio({ ...base, profile: 'pilot' });
    expect(pilot).toHaveLength(28);
    expect(pilot.every((p) => p.includes('[rule 16 required asset]'))).toBe(true);
    const release = await checkAudio({ ...base, profile: 'release' });
    expect(release).toHaveLength(153);
    expect(release.every((p) => p.includes('[rule 16 required asset]'))).toBe(true);
  });
});
