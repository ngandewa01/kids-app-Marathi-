import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { format, resolveConfig } from 'prettier';
import { formatZodError, ManifestSchema, VoicesSchema, type Manifest, type Voices } from './schema';
import { manifestPathFor, voicesPathFor } from './files';

/** JSON formatted exactly as the repository's Prettier would, so `format:check` always passes on the generated files. */
export async function formatWithPrettier(source: string, parser: 'json' | 'typescript', filepath: string) {
  // Always the repository's own Prettier settings (not whatever folder the file is written to), so the same
  // manifest gives the same bytes anywhere, and `format:check` passes on what these tools write.
  const options = (await resolveConfig(join(__dirname, '..', '..', 'package.json'))) ?? {};
  return format(source, { ...options, parser, filepath });
}

export const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

export function parseManifest(raw: unknown): { manifest: Manifest | null; problems: string[] } {
  const parsed = ManifestSchema.safeParse(raw);
  return parsed.success
    ? { manifest: parsed.data, problems: [] }
    : { manifest: null, problems: formatZodError('manifest', parsed.error) };
}

export function parseVoices(raw: unknown): { voices: Voices | null; problems: string[] } {
  const parsed = VoicesSchema.safeParse(raw);
  return parsed.success
    ? { voices: parsed.data, problems: [] }
    : { voices: null, problems: formatZodError('voices', parsed.error) };
}

export async function writeJsonFile(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, await formatWithPrettier(JSON.stringify(value), 'json', path));
}

export const writeManifest = (root: string, manifest: Manifest) =>
  writeJsonFile(manifestPathFor(root, manifest.locale), manifest);
export const writeVoices = (root: string, voices: Voices) => writeJsonFile(voicesPathFor(root), voices);

export function loadManifestFile(root: string, locale: string): unknown {
  const path = manifestPathFor(root, locale);
  if (!existsSync(path)) throw new Error(`${path} does not exist. Run: npm run audio:seed`);
  return readJson(path);
}
