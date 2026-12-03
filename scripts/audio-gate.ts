// Build gate: valid audio always; and, for a production (release) or pilot build, every required asset approved.
//   npm run audio:gate                      profile from AUDIO_PROFILE, or release when EAS_BUILD_PROFILE=production, else none
//   AUDIO_PROFILE=release npm run audio:gate
// With no profile this is the ordinary validity check, which passes with zero recordings, so development builds are unaffected.
import { checkAudio } from './audio/check';
import { audioLocales, curriculumFor, profileForBuild, ROOT } from './audio/cli';

async function main() {
  const profile = profileForBuild(process.env);
  const locales = audioLocales();
  if (locales.length === 0) throw new Error('no audio-src/<locale>/manifest.json found');
  const problems: string[] = [];
  for (const locale of locales)
    problems.push(
      ...(await checkAudio({
        root: ROOT,
        locale,
        curriculum: curriculumFor(locale),
        profile: profile ?? undefined,
      })),
    );
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(
      `\n${problems.length} audio problem(s): this build is refused${profile ? ` (profile ${profile})` : ''}.`,
    );
    process.exit(1);
  }
  console.log(
    `Audio gate passed${profile ? ` for the ${profile} profile` : ' (no required profile: validity only)'}.`,
  );
}
main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
