// Coverage: what is planned, in review and approved. `npm run audio:report`
import { loadManifestFile, parseManifest } from './audio/manifest';
import { coverageReport } from './audio/report';
import { audioLocales, curriculumFor, ROOT } from './audio/cli';

for (const locale of audioLocales()) {
  const { manifest, problems } = parseManifest(loadManifestFile(ROOT, locale));
  if (!manifest) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(coverageReport(manifest, curriculumFor(locale)).join('\n'));
}
