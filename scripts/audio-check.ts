// Validates the audio manifest, the files and the registry (rules in docs/MILESTONE_4_A1_PLAN.md section 5.2).
//   npm run audio:check
//   npm run audio:check -- --profile pilot|release     fail if an asset required in that profile is not approved and valid
//   npm run audio:check -- --base <git-ref>            also verify immutability and append-only history against that ref
//   npm run audio:check -- --work                      also compare candidates in audio-work/ with the manifest
import { checkAudio, type Profile } from './audio/check';
import { audioLocales, curriculumFor, flag, hasFlag, manifestAtRef, ROOT } from './audio/cli';

async function main() {
  const args = process.argv.slice(2);
  const profile = flag(args, 'profile') as Profile | undefined;
  if (profile && profile !== 'pilot' && profile !== 'release') {
    console.error('--profile must be pilot or release');
    process.exit(2);
  }
  const base = flag(args, 'base');
  const locales = audioLocales();
  if (locales.length === 0) {
    console.error('no audio-src/<locale>/manifest.json found. Run: npm run audio:seed');
    process.exit(1);
  }
  const problems: string[] = [];
  for (const locale of locales) {
    problems.push(
      ...(await checkAudio({
        root: ROOT,
        locale,
        curriculum: curriculumFor(locale),
        profile,
        baseManifestRaw: manifestAtRef(base, locale),
        work: hasFlag(args, 'work'),
      })),
    );
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`\n${problems.length} audio problem(s).`);
    process.exit(1);
  }
  console.log(
    `Audio assets are valid for ${locales.join(', ')}${profile ? ` (profile ${profile})` : ''}${base ? ` (compared with ${base})` : ''}.`,
  );
}
void main();
