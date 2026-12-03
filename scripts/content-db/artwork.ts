import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Curriculum } from '../../src/content/curriculumSchema';

/** The file that connects an approved asset id to its image (see the comment at the top of it). */
export const REGISTRY_PATH = 'src/ui/artwork/registry.ts';
const BEGIN = '// BEGIN ARTWORK ENTRIES';
const END = '// END ARTWORK ENTRIES';
const ENTRY = /^\s*'([^']+)':\s*require\('([^']+)'\),\s*$/;

export type RegistryEntry = { id: string; requirePath: string };

/**
 * Reads the registry as text: the build cannot load images, and the lines have one strict shape.
 * Anything between the markers that is not blank, a comment or an entry is reported, so the
 * reader can never silently disagree with the real file.
 */
export function parseRegistry(text: string): { entries: RegistryEntry[]; problems: string[] } {
  const start = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (start < 0 || end < start) {
    return { entries: [], problems: [`${REGISTRY_PATH}: the "${BEGIN}" / "${END}" markers are missing`] };
  }
  const entries: RegistryEntry[] = [];
  const problems: string[] = [];
  for (const line of text.slice(start + BEGIN.length, end).split('\n')) {
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('//')) continue;
    const match = ENTRY.exec(line);
    if (!match) {
      problems.push(`${REGISTRY_PATH}: cannot read this line (expected 'id': require('path'),): ${trimmed}`);
      continue;
    }
    if (entries.some((entry) => entry.id === match[1])) {
      problems.push(`${REGISTRY_PATH}: ${match[1]} is listed twice`);
      continue;
    }
    entries.push({ id: match[1], requirePath: match[2] });
  }
  return { entries, problems };
}

const readRegistry = (registryPath: string) =>
  parseRegistry(existsSync(registryPath) ? readFileSync(registryPath, 'utf8') : '');

/**
 * Every approved asset must be in the registry, pointing at the very file the content names; every
 * registry entry must point at an existing file. (An entry nobody approves is reported by `orphanProblems`.)
 */
export function artworkRegistryProblems(
  curriculum: Curriculum,
  sourceRoot: string,
  registryPath = REGISTRY_PATH,
): string[] {
  const { entries, problems } = readRegistry(registryPath);
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const registryDir = dirname(resolve(registryPath));
  const found = [...problems];
  for (const asset of curriculum.assets.filter((a) => a.status === 'approved')) {
    const entry = byId.get(asset.id);
    const file = resolve(sourceRoot, curriculum.pack.language, 'assets', asset.file ?? '');
    if (!entry) {
      found.push(`approved asset ${asset.id} is not in the artwork registry (${registryPath})`);
    } else if (resolve(registryDir, entry.requirePath) !== file) {
      found.push(
        `artwork registry: ${asset.id} points at ${entry.requirePath}, but the content says ${join(sourceRoot, curriculum.pack.language, 'assets', asset.file ?? '')}`,
      );
    }
  }
  for (const entry of entries) {
    if (!existsSync(resolve(registryDir, entry.requirePath))) {
      found.push(`artwork registry: ${entry.id} points at a file that does not exist: ${entry.requirePath}`);
    }
  }
  return found;
}

/** Registry entries whose asset is not approved in ANY language pack. */
export function orphanProblems(curricula: Curriculum[], registryPath = REGISTRY_PATH): string[] {
  const approved = new Set(
    curricula.flatMap((c) => c.assets.filter((a) => a.status === 'approved').map((a) => a.id)),
  );
  return readRegistry(registryPath)
    .entries.filter((entry) => !approved.has(entry.id))
    .map((entry) => `artwork registry: ${entry.id} is not an approved asset in any content pack`);
}
