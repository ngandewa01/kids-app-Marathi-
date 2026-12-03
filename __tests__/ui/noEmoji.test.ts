import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PACK_STRINGS } from '../../src/i18n';

/** The product rule: learning content and the interface use designed visuals, never emoji. */
const EMOJI = /\p{Extended_Pictographic}|️/u;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe('no emoji in the interface', () => {
  it('in any interface string, in any language', () => {
    expect(EMOJI.test(JSON.stringify(PACK_STRINGS))).toBe(false);
  });

  it('in the code of the screens, components, features and strings', () => {
    const offenders = ['src/ui', 'src/features', 'src/app', 'src/i18n']
      .flatMap(files)
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .filter((file) => EMOJI.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);
  });
});
