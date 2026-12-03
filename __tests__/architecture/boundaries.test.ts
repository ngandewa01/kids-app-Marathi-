/** @jest-environment node */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

/**
 * The layer rules in eslint.config.js are only worth having if they actually fire. These tests lint
 * small made-up files and check that wrong-way imports are rejected and allowed ones are not.
 * ESLint runs as its own process, because it cannot load its configuration inside Jest.
 */
const eslintBin = path.join(process.cwd(), 'node_modules', 'eslint', 'bin', 'eslint.js');

function restrictedImportErrors(file: string, code: string): number {
  const run = spawnSync(
    process.execPath,
    [eslintBin, '--stdin', '--stdin-filename', file, '--format', 'json'],
    {
      cwd: process.cwd(),
      input: code,
      encoding: 'utf8',
    },
  );
  const [result] = JSON.parse(run.stdout) as { messages: { ruleId: string | null }[] }[];
  return result.messages.filter((message) => message.ruleId === 'no-restricted-imports').length;
}

describe('layer rules', () => {
  test('domain may not use React Native', () => {
    expect(
      restrictedImportErrors(
        'src/domain/x.ts',
        "import { View } from 'react-native';\nexport const v = View;\n",
      ),
    ).toBe(1);
  });

  test('domain may not use the UI layer', () => {
    expect(
      restrictedImportErrors(
        'src/domain/x.ts',
        "import { colors } from '../ui/theme';\nexport const c = colors;\n",
      ),
    ).toBe(1);
  });

  test('domain may not use the database layer', () => {
    expect(
      restrictedImportErrors('src/domain/x.ts', "import * as db from 'expo-sqlite';\nexport const d = db;\n"),
    ).toBe(1);
  });

  test('domain may use content types', () => {
    expect(
      restrictedImportErrors(
        'src/domain/x.ts',
        "import type { Item } from '../content/schema';\nexport type T = Item;\n",
      ),
    ).toBe(0);
  });

  test('ui may not use the data layer', () => {
    expect(
      restrictedImportErrors('src/ui/x.ts', "import { open } from '../data/db';\nexport const o = open;\n"),
    ).toBe(1);
  });

  test('ui may use translations', () => {
    expect(
      restrictedImportErrors(
        'src/ui/x.ts',
        "import { useStrings } from '../i18n';\nexport const u = useStrings;\n",
      ),
    ).toBe(0);
  });

  test('data may not use the UI layer', () => {
    expect(
      restrictedImportErrors(
        'src/data/x.ts',
        "import { colors } from '../ui/theme';\nexport const c = colors;\n",
      ),
    ).toBe(1);
  });

  test('data may use domain rules, content and translations', () => {
    expect(
      restrictedImportErrors(
        'src/data/x.ts',
        "import { MAX_PROFILES } from '../domain/profile';\nimport { findPack } from '../content/packs';\nimport { useLanguage } from '../i18n';\nexport const x = [MAX_PROFILES, findPack, useLanguage];\n",
      ),
    ).toBe(0);
  });

  test('content may not use the UI layer', () => {
    expect(
      restrictedImportErrors(
        'src/content/x.ts',
        "import { colors } from '../ui/theme';\nexport const c = colors;\n",
      ),
    ).toBe(1);
  });
});
