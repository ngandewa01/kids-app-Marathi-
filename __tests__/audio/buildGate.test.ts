import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NON_RELEASE_EAS_PROFILES, profileForBuild } from '../../scripts/audio/cli';

jest.setTimeout(60_000);
const ROOT = process.cwd();
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), 'utf8');

/** Runs the EAS lifecycle hook the way EAS does (`npm run <hook>`), with EAS-style environment variables. */
function runHook(env: Record<string, string>) {
  const clean: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ['EAS_BUILD', 'EAS_BUILD_PROFILE', 'AUDIO_PROFILE']) delete clean[key];
  return spawnSync('npm', ['run', '-s', 'eas-build-post-install'], {
    cwd: ROOT,
    env: { ...clean, ...env },
    encoding: 'utf8',
  });
}

/** The steps of a workflow file as text blocks (a step starts with "      - " at the steps indent). */
function steps(workflow: string): string[] {
  return workflow.split(/\n(?=      - )/).slice(1);
}

describe('EAS production builds: the hook is the one Expo documents, and it gates', () => {
  // Hook names, EAS_BUILD / EAS_BUILD_PROFILE: Expo docs source, docs/pages/build-reference/npm-hooks.mdx and
  // docs/pages/eas/environment-variables/usage.mdx (read from github.com/expo/expo, main branch).
  const pkg = JSON.parse(read('package.json'));
  const eas = JSON.parse(read('eas.json'));

  it('package.json defines eas-build-post-install, and it runs the audio gate', () => {
    expect(pkg.scripts['eas-build-post-install']).toBe('npm run audio:gate');
    expect(pkg.scripts['audio:gate']).toBe('tsx scripts/audio-gate.ts');
  });

  it('eas.json has a production profile and no custom-build config (lifecycle hooks are NOT run by custom builds)', () => {
    expect(eas.build.production).toBeDefined();
    for (const [name, profile] of Object.entries<Record<string, unknown>>(eas.build)) {
      expect([name, 'config' in profile]).toEqual([name, false]);
    }
  });

  it('every eas.json profile is either a developer profile or a release profile that is gated', () => {
    for (const name of Object.keys(eas.build)) {
      const profile = profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: name });
      const isDeveloper = (NON_RELEASE_EAS_PROFILES as readonly string[]).includes(name);
      expect([name, profile]).toEqual([name, isDeveloper ? null : 'release']);
    }
    expect(profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production' })).toBe('release');
  });

  it('a profile name nobody listed, or none at all, on EAS is a release build (fail closed)', () => {
    for (const name of ['staging', 'release', 'beta', 'Production', 'PRODUCTION', '']) {
      expect(profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: name })).toBe('release');
    }
    expect(profileForBuild({ EAS_BUILD: 'true' })).toBe('release');
  });

  it('nothing can lower a release build on EAS: AUDIO_PROFILE none, pilot or garbage', () => {
    for (const override of ['none', 'pilot', '', 'whatever']) {
      expect(
        profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production', AUDIO_PROFILE: override }),
      ).toBe('release');
    }
  });

  it('development and preview builds, and CI, need no approved recordings', () => {
    expect(profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'development' })).toBeNull();
    expect(profileForBuild({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'preview' })).toBeNull();
    expect(profileForBuild({ CI: 'true' })).toBeNull();
    expect(profileForBuild({})).toBeNull();
  });

  describe('reproducible: run the hook as an EAS build would', () => {
    it('production FAILS today (every required asset is unapproved) and says the build is refused', () => {
      const result = runHook({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production' });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toMatch(/\[rule 16 required asset\]/);
      expect(result.stderr).toMatch(/this build is refused \(profile release\)/);
    });

    it('production still FAILS when someone sets AUDIO_PROFILE=none', () => {
      const result = runHook({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'production', AUDIO_PROFILE: 'none' });
      expect(result.status).not.toBe(0);
      expect(result.stderr).toMatch(/refused \(profile release\)/);
    });

    it('an unlisted profile FAILS too', () => {
      expect(runHook({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: 'staging' }).status).not.toBe(0);
    });

    it('development and preview PASS with zero approved recordings', () => {
      for (const profile of ['development', 'preview']) {
        const result = runHook({ EAS_BUILD: 'true', EAS_BUILD_PROFILE: profile });
        expect([profile, result.status, result.stderr]).toEqual([profile, 0, '']);
      }
    });

    it('an ordinary local or CI run (no EAS variables) passes', () => {
      expect(runHook({}).status).toBe(0);
    });
  });
});

describe('workflows that can produce an installable build', () => {
  const files = readdirSync(join(ROOT, '.github/workflows')).filter((f) => f.endsWith('.yml'));
  const builds = /gradlew\s+(assemble|bundle)(Release|Debug)|eas(-cli(@\S+)?)?\s+build/;

  it('finds the workflows (so this test cannot pass by checking nothing)', () => {
    expect(files).toEqual(expect.arrayContaining(['android-apk.yml', 'ci.yml', 'audio-release-gate.yml']));
  });

  it('every workflow that builds an APK or AAB runs the audio gate, before the build and with no condition', () => {
    const builders = files.filter((f) => builds.test(read('.github/workflows', f)));
    expect(builders).toEqual(['android-apk.yml']);
    for (const file of builders) {
      const all = steps(read('.github/workflows', file));
      const gate = all.findIndex((s) => /run: npm run audio:gate/.test(s));
      const build = all.findIndex((s) => builds.test(s));
      expect(gate).toBeGreaterThanOrEqual(0);
      expect(gate).toBeLessThan(build);
      expect(all[gate]).not.toMatch(/\n\s+if:/); // cannot be skipped
      expect(all[gate]).not.toMatch(/continue-on-error/);
    }
  });

  it('the APK workflow has no way to choose "none": a release build is always the release profile', () => {
    const text = read('.github/workflows/android-apk.yml');
    expect(text).not.toMatch(/audio_profile/);
    expect(text).toMatch(/build_kind:[\s\S]*options: \[test, release\]/);
    const gate = steps(text).find((s) => /run: npm run audio:gate/.test(s))!;
    expect(gate).toMatch(/AUDIO_PROFILE: \$\{\{ inputs\.build_kind == 'release' && 'release' \|\| '' \}\}/);
    expect(gate).not.toMatch(/none|pilot/);
  });

  it('a release build refuses developer tools and development clients', () => {
    const guard = steps(read('.github/workflows/android-apk.yml')).find((s) =>
      /carries no developer tools/.test(s),
    )!;
    expect(guard).toMatch(/\[ "\$KIND" = "release" \]/);
    expect(guard).toMatch(/DEV_TOOLS/);
    expect(guard).toMatch(/DEV_CLIENT/);
    expect(guard).toMatch(/exit 1/);
    expect(guard).not.toMatch(/\n\s+if:/);
  });

  it('the release-gate workflow runs on release tags and on demand, checks the release profile, and exports both bundles', () => {
    const text = read('.github/workflows/audio-release-gate.yml');
    expect(text).toMatch(/tags: \['v\*', 'release-\*'\]/);
    expect(text).toMatch(/workflow_dispatch/);
    expect(text).toMatch(/audio:check -- --profile "\$PROFILE"/);
    expect(text).toMatch(/PROFILE: \$\{\{ inputs\.profile \|\| 'release' \}\}/);
    for (const step of steps(text)) expect(step).not.toMatch(/continue-on-error/);
    expect(text).toMatch(/export:android[\s\S]*check:audio-bundle[\s\S]*export:ios[\s\S]*check:audio-bundle/);
  });

  it('the everyday CI keeps working with zero recordings: it runs the validity check, never a required profile', () => {
    const text = read('.github/workflows/ci.yml');
    expect(text).toMatch(/npm run audio:check -- --base/);
    expect(text).not.toMatch(/--profile/);
  });
});
