// CI check: the committed content databases must match their source, and be healthy.
//   npm run content:check
// If it fails after you edited content-src/, run `npm run content:build` and commit the result.
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CurriculumError } from '../src/content/curriculumChecks';
import { contentAssetPath, contentFileName } from '../src/data/content/packNames';
import { buildPack, registryOrphans, sourceLanguages } from './content-db/build';
import { databaseHealthProblems, dumpDatabase } from './content-db/dump';

/** What differs between two dumps: the first few differing lines, so the cause is easy to see. */
export function firstDifferences(committed: string, rebuilt: string, limit = 6): string[] {
  const a = committed.split('\n');
  const b = rebuilt.split('\n');
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length) && out.length < limit; i += 1) {
    if (a[i] !== b[i])
      out.push(`line ${i + 1}\n    committed: ${a[i] ?? '(none)'}\n    source:    ${b[i] ?? '(none)'}`);
  }
  return out;
}

export function checkContentDatabases(
  languages = sourceLanguages(),
  committedDir = 'assets/content',
): string[] {
  const problems: string[] = [];
  const scratch = mkdtempSync(join(tmpdir(), 'content-check-'));
  try {
    for (const language of languages) {
      const committed = join(committedDir, contentFileName(language));
      if (!existsSync(committed)) {
        problems.push(`${contentAssetPath(language)} is missing. Run: npm run content:build`);
        continue;
      }
      const unhealthy = databaseHealthProblems(committed);
      for (const p of unhealthy) problems.push(`${committed}: ${p}`);
      if (unhealthy.length > 0) continue; // a damaged file cannot be compared; rebuild it
      const rebuilt = join(scratch, contentFileName(language));
      try {
        buildPack(language, rebuilt);
      } catch (error) {
        problems.push(error instanceof CurriculumError ? error.message : String(error));
        continue;
      }
      const diff = firstDifferences(dumpDatabase(committed), dumpDatabase(rebuilt));
      if (diff.length > 0) {
        problems.push(
          `${committed} does not match content-src/${language}. Run: npm run content:build\n  ${diff.join('\n  ')}`,
        );
      }
    }
    if (existsSync(committedDir)) {
      for (const file of readdirSync(committedDir).filter((f) => f.endsWith('.db'))) {
        if (!languages.some((language) => contentFileName(language) === file)) {
          problems.push(`${committedDir}/${file} has no source in content-src/`);
        }
      }
    }
    problems.push(...registryOrphans(languages));
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
  return problems;
}

if (require.main === module) {
  const problems = checkContentDatabases();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('Committed content databases match their source.');
}
