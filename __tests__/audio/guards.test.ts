import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { listFiles } from '../../scripts/audio/files';

jest.setTimeout(60_000);
const ROOT = process.cwd();
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), 'utf8');
const sources = (dir: string) => listFiles(join(ROOT, dir)).filter((f) => /\.(ts|tsx)$/.test(f));

describe('only the engine adapter imports expo-audio (R7, plan section 5)', () => {
  it('no file in src/ except expoEngine.ts and the developer-only src/dev imports it', () => {
    const importers = sources('src')
      .map((f) => join('src', f))
      .filter((f) => /from 'expo-audio'|require\('expo-audio'\)/.test(read(f)));
    expect(importers.filter((f) => !f.startsWith('src/dev/')).sort()).toEqual(['src/audio/expoEngine.ts']);
  });

  it('the audio layer imports no React, no data, no domain, no content and no screens', () => {
    for (const f of sources('src/audio').filter(
      (f) => f !== 'expoEngine.ts' && !f.startsWith('generated/'),
    )) {
      const text = read('src/audio', f);
      expect([f, /from '(react|react-native|zustand|expo-router|expo-sqlite)[^']*'/.test(text)]).toEqual([
        f,
        false,
      ]);
      expect([f, /from '(\.\.\/)+(data|domain|content|features|app|ui)\//.test(text)]).toEqual([f, false]);
    }
  });

  it('nothing in src/ imports test support or the A0 prototype (developer and test audio never ships)', () => {
    const offenders = sources('src')
      .filter((f) => !f.startsWith('dev/'))
      .filter((f) => /test-support|audioA0|spike-a0|assets\/spikes/.test(read('src', f)));
    expect(offenders).toEqual([]);
  });
});

describe('the lint rules fail on a deliberate violation', () => {
  // ESLint runs as its own process (its flat config is loaded with a dynamic import, which Jest's sandbox does not allow).
  const lint = async (code: string, filePath: string) => {
    const run = spawnSync(
      join(ROOT, 'node_modules/.bin/eslint'),
      ['--stdin', '--stdin-filename', join(ROOT, filePath), '--format', 'json'],
      { cwd: ROOT, input: code, encoding: 'utf8' },
    );
    const [result] = JSON.parse(run.stdout) as { messages: { ruleId: string | null }[] }[];
    return result.messages.filter((m) => m.ruleId === 'no-restricted-imports');
  };

  it('a screen or feature importing expo-audio is an error', async () => {
    expect(
      await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/features/lessons/x.ts'),
    ).toHaveLength(1);
    expect(
      await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/app/(parent)/x.tsx'),
    ).toHaveLength(1);
    expect(
      await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/audio/manager.ts'),
    ).toHaveLength(1);
    expect(await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/domain/x.ts')).toHaveLength(
      1,
    );
  });

  it('the engine adapter and the developer-only code may import it', async () => {
    expect(
      await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/audio/expoEngine.ts'),
    ).toHaveLength(0);
    expect(
      await lint("import { createAudioPlayer } from 'expo-audio';\n", 'src/dev/spikes/x.ts'),
    ).toHaveLength(0);
  });

  it('the audio layer may not import data, domain, content, features, screens, ui or React', async () => {
    for (const bad of [
      "import { useData } from '../data/store';\n",
      "import { x } from '../domain/profile';\n",
      "import { x } from '../content/packs';\n",
      "import { x } from '../features/lessons/x';\n",
      "import { x } from '../ui/theme';\n",
      "import { useState } from 'react';\n",
    ]) {
      expect([bad, (await lint(bad, 'src/audio/manager.ts')).length]).toEqual([bad, 1]);
    }
  });

  it('data and domain may not import the audio layer', async () => {
    expect(await lint("import { x } from '../audio/settings';\n", 'src/domain/x.ts')).toHaveLength(1);
  });
});
