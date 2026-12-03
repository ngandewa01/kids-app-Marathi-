import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import {
  artworkRegistryProblems,
  orphanProblems,
  parseRegistry,
  REGISTRY_PATH,
} from '../../scripts/content-db/artwork';
import type { Curriculum } from '../../src/content/curriculumSchema';
import { ARTWORK_REGISTRY } from '../../src/ui/artwork/registry';
import { artworkFor, createArtworkLookup } from '../../src/ui/artwork';
import { marathi } from '../../test-support/lessons';

/**
 * The registry is the only link between approved artwork and its image file. These tests use
 * fake assets in a temporary folder: no approved artwork exists, and none is added here.
 */

let scratch: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), 'artwork-'));
  mkdirSync(join(scratch, 'mr-IN', 'assets'), { recursive: true });
});
afterEach(() => rmSync(scratch, { recursive: true, force: true }));

const base = marathi();
/** The real content with the named assets approved (file `<id>.png`). */
function approving(ids: string[]): Curriculum {
  return {
    ...base,
    assets: base.assets.map((a) =>
      ids.includes(a.id) ? { ...a, status: 'approved', file: `${a.id}.png` } : a,
    ),
  };
}
const file = (id: string) => join(scratch, 'mr-IN', 'assets', `${id}.png`);
const touch = (id: string) => writeFileSync(file(id), 'png');
const registry = (lines: string[]) => {
  const path = join(scratch, 'registry.ts');
  writeFileSync(path, ['// BEGIN ARTWORK ENTRIES', ...lines, '// END ARTWORK ENTRIES'].join('\n'));
  return path;
};
const entry = (id: string, target = file(id)) => `  '${id}': require('${relative(scratch, target)}'),`;

describe('the real registry', () => {
  it('is empty, because no artwork is approved', () => {
    expect(Object.keys(ARTWORK_REGISTRY)).toEqual([]);
    expect(base.assets.filter((a) => a.status === 'approved')).toEqual([]);
  });

  it('is read by the build exactly as the app sees it', () => {
    const text = readFileSync(REGISTRY_PATH, 'utf8');
    const parsed = parseRegistry(text);
    expect(parsed.problems).toEqual([]);
    expect(parsed.entries.map((e) => e.id).sort()).toEqual(Object.keys(ARTWORK_REGISTRY).sort());
  });

  it('passes the build check with nothing approved', () => {
    expect(artworkRegistryProblems(base, 'content-src')).toEqual([]);
    expect(orphanProblems([base])).toEqual([]);
  });
});

describe('the registry check', () => {
  it('accepts an approved asset that is registered with its file', () => {
    touch('img.fruits.apple');
    const path = registry([entry('img.fruits.apple')]);
    expect(artworkRegistryProblems(approving(['img.fruits.apple']), scratch, path)).toEqual([]);
  });

  it('refuses an approved asset that is not registered', () => {
    touch('img.fruits.apple');
    const problems = artworkRegistryProblems(approving(['img.fruits.apple']), scratch, registry([]));
    expect(problems).toEqual([expect.stringMatching(/img\.fruits\.apple is not in the artwork registry/)]);
  });

  it('refuses an entry that points at a different file than the content names', () => {
    touch('img.fruits.apple');
    writeFileSync(join(scratch, 'other.png'), 'png');
    const path = registry([entry('img.fruits.apple', join(scratch, 'other.png'))]);
    expect(artworkRegistryProblems(approving(['img.fruits.apple']), scratch, path)).toEqual([
      expect.stringMatching(/img\.fruits\.apple points at .*other\.png, but the content says/),
    ]);
  });

  it('refuses an entry whose file does not exist', () => {
    const path = registry([entry('img.fruits.apple')]); // file never created
    expect(artworkRegistryProblems(approving([]), scratch, path)).toEqual([
      expect.stringMatching(/does not exist/),
    ]);
  });

  it('refuses a registry entry that no content pack approves', () => {
    touch('img.fruits.apple');
    const path = registry([entry('img.fruits.apple')]);
    expect(orphanProblems([base], path)).toEqual([
      expect.stringMatching(/not an approved asset in any content pack/),
    ]);
    expect(orphanProblems([approving(['img.fruits.apple'])], path)).toEqual([]);
  });

  it('reports lines it cannot read, duplicates and missing markers instead of ignoring them', () => {
    expect(
      parseRegistry("// BEGIN ARTWORK ENTRIES\n  'a': require(somewhere),\n// END ARTWORK ENTRIES").problems,
    ).toEqual([expect.stringMatching(/cannot read this line/)]);
    const twice = "  'a': require('x.png'),\n  'a': require('y.png'),";
    expect(parseRegistry(`// BEGIN ARTWORK ENTRIES\n${twice}\n// END ARTWORK ENTRIES`).problems).toEqual([
      expect.stringMatching(/listed twice/),
    ]);
    expect(parseRegistry('export const X = {};').problems).toEqual([
      expect.stringMatching(/markers are missing/),
    ]);
  });
});

describe('looking artwork up', () => {
  it('finds a registered asset and nothing else (not even inherited names)', () => {
    const lookup = createArtworkLookup({ 'img.fruits.apple': { uri: 'fake' } });
    expect(lookup('img.fruits.apple')).toEqual({ uri: 'fake' });
    expect(lookup('img.fruits.mango')).toBeUndefined();
    expect(lookup('toString')).toBeUndefined();
    expect(artworkFor('img.fruits.apple')).toBeUndefined(); // the real registry is empty
  });
});
