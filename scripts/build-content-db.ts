// Builds the content database for every language in content-src/ (or the ones named).
//   npm run content:build              all languages
//   npm run content:build -- mr-IN     one language
// The result is committed. `npm run content:check` (and CI) fails if it is out of date.
import { CurriculumError } from '../src/content/curriculumChecks';
import { buildPack, describeBuild, registryOrphans, sourceLanguages } from './content-db/build';

const requested = process.argv.slice(2);
const languages = requested.length > 0 ? requested : sourceLanguages();
let failed = false;

for (const language of languages) {
  try {
    const { curriculum, contentVersion, outPath } = buildPack(language);
    console.log(`built ${outPath}`);
    for (const line of describeBuild(curriculum, contentVersion)) console.log(`  ${line}`);
  } catch (error) {
    failed = true;
    console.error(error instanceof CurriculumError ? error.message : error);
  }
}
if (requested.length === 0) {
  for (const problem of registryOrphans()) {
    failed = true;
    console.error(problem);
  }
}
process.exit(failed ? 1 : 0);
