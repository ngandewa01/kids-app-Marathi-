import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseManifest } from '../../scripts/audio/manifest';

/**
 * A3.3 final Marathi context review (documentation only): 40 combinations, the owner's wording unchanged,
 * proposed pilot 31 against a manifest and mapping that still hold 28.
 */
const ROOT = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const report = read('docs/audio-pilot-language-review.md');
const manifest = parseManifest(JSON.parse(read('audio-src/mr-IN/manifest.json'))).manifest!;

const WORDS = ['एक', 'दोन', 'तीन', 'चार', 'पाच', 'लाल', 'निळा', 'हिरवा', 'पिवळा', 'नारिंगी'];
const VARIATIONS = ['कुठे आहे?', 'कुठे दिसतंय?', 'शोधून दाखव!', 'दाखव बरं!'];

const rows = report
  .split('\n')
  .filter((l) => /^\| \d+ \| /.test(l))
  .map((l) =>
    l
      .replace(/^\||\|\s*$/g, '')
      .split('|')
      .map((c) => c.trim()),
  )
  .filter((cells) => cells.length === 10); // the combination table; other small tables have fewer columns

describe('A3.3 language review report', () => {
  it('contains exactly the 40 combinations: four variations by ten words, each once', () => {
    expect(rows).toHaveLength(40);
    const seen = new Set<string>();
    for (const row of rows) {
      expect(row).toHaveLength(10);
      const word = WORDS.find((w) => row[1].startsWith(w + ' '));
      const variation = VARIATIONS.find((v) => row[2].endsWith(v));
      expect([word, variation].every(Boolean)).toBe(true);
      expect(row[3]).toBe(`${word} ${variation}`);
      seen.add(`${word}|${variation}`);
      for (const i of [4, 5, 6, 7, 8]) expect(row[i].length).toBeGreaterThan(0);
    }
    expect(seen.size).toBe(40);
  });

  it("uses the owner's four variations exactly and keeps नारिंगी as written", () => {
    for (const v of VARIATIONS) expect(report).toContain(v);
    expect(report).toContain('नारिंगी');
    expect(report).not.toContain('केशरी');
  });

  it('is clearly an engineer screening and a draft, not a language ruling or an approval', () => {
    expect(report.split('\n').slice(0, 4).join('\n')).toMatch(/DRAFT/);
    expect(report).toMatch(/not a qualified Marathi speaker/);
    expect(report).toMatch(/non-authoritative/);
    expect(report).toMatch(/does \*\*not\*\* change the owner's selected wording/);
    expect(report).toMatch(
      /educator review pending, native-speaker review pending, recording approval pending/,
    );
    expect(report).not.toMatch(/\*\*approved\*\*/i);
  });

  it('keeps recommended alternatives separate from the owner-selected wording and applies none', () => {
    expect(report).toMatch(/SEPARATE from the owner's wording; none applied/);
    expect(report).toMatch(/\*\*Owner-selected \(unchanged\)\*\*/);
    expect(report).toMatch(/Neither alternative is applied/);
  });

  it('states the pilot count: 31 proposed, 28 and 153 assets today, with Option B ids', () => {
    expect(report).toMatch(/\*\*31\*\*/);
    expect(report).toMatch(/Pilot clips\s*\|\s*28\s*\|\s*\*\*31\*\*/);
    expect(report).toMatch(/Manifest assets\s*\|\s*153\s*\|\s*156/);
    for (const k of ['a', 'b', 'c', 'd']) expect(report).toContain(`pick-picture-suffix.${k}`);
  });

  it('changes nothing in the manifest: 28 pilot clips, 153 assets, none approved, no proposed id present', () => {
    expect(manifest.assets).toHaveLength(153);
    expect(manifest.assets.filter((a) => a.requiredIn.includes('pilot'))).toHaveLength(28);
    expect(manifest.assets.every((a) => a.currentRevision === null && a.history.length === 0)).toBe(true);
    const ids = new Set(manifest.assets.map((a) => a.id));
    expect(ids.has('mr-IN.narrator.prompt.pick-picture-suffix')).toBe(true);
    for (const k of ['a', 'b', 'c', 'd'])
      expect(ids.has(`mr-IN.narrator.prompt.pick-picture-suffix.${k}`)).toBe(false);
  });
});
