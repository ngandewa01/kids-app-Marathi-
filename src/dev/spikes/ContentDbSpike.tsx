import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { openDatabaseAsync } from 'expo-sqlite';
import { colors, space } from '../../ui/theme';
import { ensureContentDb, type InstallResult } from './contentDb/installer';
import { bundledFile, expoContentFiles, fileIn } from './contentDb/expoFiles';
import { Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer screen and its fixtures must not be in a normal build. */
export const CONTENT_DB_SPIKE = 'CONTENT_DB_SPIKE';

const V1 = require('../../../assets/spikes/spike-content-v1.db') as number;
const V2 = require('../../../assets/spikes/spike-content-v2.db') as number;
const FUTURE = require('../../../assets/spikes/spike-content-future.db') as number;

const NAME = 'content.spike.db';

type Line = { ok: boolean | null; text: string };

/** Children and settings in the real user.db, read only, so we can prove it is not touched. */
async function userSnapshot(): Promise<string> {
  try {
    const db = await openDatabaseAsync('user.db');
    const profiles = await db.getAllAsync<Record<string, unknown>>(
      'SELECT id, nickname, age_months FROM child_profiles ORDER BY id',
    );
    const settings = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM child_settings');
    return `children=${profiles.length} settings=${settings?.n ?? 0} ${JSON.stringify(profiles)}`;
  } catch (error) {
    return `unreadable (${error instanceof Error ? error.message : String(error)})`;
  }
}

async function installedVersion(): Promise<string> {
  const file = fileIn(NAME);
  if (!file.exists) return 'none';
  try {
    const db = await openDatabaseAsync(NAME, { useNewConnection: true });
    try {
      const row = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM content_meta WHERE key = 'content_version'",
      );
      return `content ${row?.value ?? '?'}, ${file.size} bytes`;
    } finally {
      await db.closeAsync();
    }
  } catch {
    return `unreadable, ${file.size} bytes`;
  }
}

const describe = (result: InstallResult) =>
  `${result.status} (content ${result.meta.contentVersion}${result.problem ? `, problem: ${result.problem}` : ''})`;

/** Runs the normal start-up install and reports what happened. */
async function start(bundle: number, afterCopy?: Parameters<typeof expoContentFiles>[1]) {
  try {
    return {
      result: await ensureContentDb(expoContentFiles(bundle, afterCopy), NAME),
      code: null as string | null,
    };
  } catch (error) {
    const code = (error as { code?: string }).code ?? String(error);
    return { result: null, code };
  }
}

async function wipe() {
  for (const suffix of ['', '.tmp', '-journal', '-wal', '-shm']) {
    const file = fileIn(NAME + suffix);
    if (file.exists) file.delete();
  }
}

async function place(bundle: number) {
  await (await bundledFile(bundle)).copy(fileIn(NAME), { overwrite: true });
}

const interruptHalfway = async (copied: {
  bytes(): Promise<Uint8Array>;
  write(c: Uint8Array): Promise<void>;
}) => {
  const bytes = await copied.bytes();
  await copied.write(bytes.slice(0, bytes.length >> 1));
  throw new Error('simulated: app killed halfway through the copy');
};

type Scenario = { title: string; run: (say: (ok: boolean | null, text: string) => void) => Promise<void> };

const SCENARIOS: Scenario[] = [
  {
    title: '1 · Fresh install',
    run: async (say) => {
      await wipe();
      const { result, code } = await start(V2);
      say(result?.status === 'installed', `first start: ${result ? describe(result) : code}`);
      say(null, `installed: ${await installedVersion()}`);
    },
  },
  {
    title: '2 · Replace an older database',
    run: async (say) => {
      await wipe();
      await place(V1);
      say(null, `before: ${await installedVersion()}`);
      const { result, code } = await start(V2);
      say(
        result?.status === 'replaced' && result.meta.contentVersion === 2,
        `start: ${result ? describe(result) : code}`,
      );
      say(null, `after: ${await installedVersion()}`);
    },
  },
  {
    title: '3 · Truncated installed copy (crash damage)',
    run: async (say) => {
      await start(V2);
      const file = fileIn(NAME);
      const bytes = await file.bytes();
      await file.write(bytes.slice(0, bytes.length >> 1));
      say(null, `damaged: ${await installedVersion()}`);
      const { result, code } = await start(V2);
      say(result?.status === 'repaired', `start: ${result ? describe(result) : code}`);
      say(null, `after: ${await installedVersion()}`);
    },
  },
  {
    title: '4 · Copy interrupted, first install',
    run: async (say) => {
      await wipe();
      const first = await start(V2, interruptHalfway);
      say(
        first.code === 'copy-failed' && !fileIn(NAME).exists && !fileIn(`${NAME}.tmp`).exists,
        `interrupted start: ${first.code ?? 'no error?'}; installed file: ${fileIn(NAME).exists ? 'present' : 'absent'}; temp file: ${fileIn(`${NAME}.tmp`).exists ? 'left over' : 'cleaned'}`,
      );
      const again = await start(V2);
      say(
        again.result?.status === 'installed',
        `next start: ${again.result ? describe(again.result) : again.code}`,
      );
    },
  },
  {
    title: '5 · Copy interrupted, update (older copy must survive)',
    run: async (say) => {
      await wipe();
      await place(V1);
      const first = await start(V2, interruptHalfway);
      say(
        first.result?.status === 'kept-previous' && first.result.meta.contentVersion === 1,
        `interrupted start: ${first.result ? describe(first.result) : first.code}`,
      );
      const again = await start(V2);
      say(
        again.result?.status === 'replaced',
        `next start: ${again.result ? describe(again.result) : again.code}`,
      );
    },
  },
  {
    title: '6 · Unsupported (newer) content layout',
    run: async (say) => {
      await wipe();
      await start(V2);
      const before = await fileIn(NAME).digest('SHA-256');
      const refused = await start(FUTURE);
      const after = await fileIn(NAME).digest('SHA-256');
      say(refused.code === 'unsupported-schema', `start with a newer layout: ${refused.code ?? 'accepted?'}`);
      say(
        before === after && !fileIn(`${NAME}.tmp`).exists,
        `installed copy unchanged: ${before === after}; temp file cleaned: ${!fileIn(`${NAME}.tmp`).exists}`,
      );
    },
  },
  {
    title: '7 · Read-only use',
    run: async (say) => {
      await start(V2);
      const db = await openDatabaseAsync(NAME, { useNewConnection: true });
      try {
        await db.execAsync('PRAGMA query_only = ON');
        const rows = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM categories');
        say(rows?.n === 3, `read: ${rows?.n} categories`);
        let refused = false;
        try {
          await db.execAsync("INSERT INTO categories VALUES ('x', 'x')");
        } catch {
          refused = true;
        }
        say(refused, `write refused with query_only: ${refused}`);
      } finally {
        await db.closeAsync();
      }
    },
  },
];

export function ContentDbSpike() {
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);

  const append = useCallback((added: Line[]) => setLines((current) => [...current, ...added]), []);

  // What a normal app start does. After a force-close and relaunch this line must say "current".
  useEffect(() => {
    void (async () => {
      const { result, code } = await start(V2);
      append([
        { ok: null, text: `APP START → ${result ? describe(result) : code} · ${await installedVersion()}` },
      ]);
    })();
  }, [append]);

  const run = async (scenario: Scenario) => {
    if (busy) return;
    setBusy(true);
    const out: Line[] = [{ ok: null, text: `── ${scenario.title}` }];
    const before = await userSnapshot();
    try {
      await scenario.run((ok, text) => out.push({ ok, text }));
    } catch (error) {
      out.push({
        ok: false,
        text: `scenario crashed: ${error instanceof Error ? error.message : String(error)}`,
      });
    }
    const after = await userSnapshot();
    out.push({
      ok: before === after,
      text: `user.db unchanged: ${before === after} (${before.split(' ').slice(0, 2).join(' ')})`,
    });
    append(out);
    setBusy(false);
  };

  return (
    <Section
      title="Content database install (Milestone 3 · C0)"
      note="Installs a bundled read-only database into the SQLite folder. Each button sets up a situation, runs the normal start-up install, and prints ✓ or ✗. Use 'App start' after force-closing the app to test a restart."
    >
      <View style={styles.buttons}>
        {SCENARIOS.map((scenario) => (
          <TouchableOpacity
            key={scenario.title}
            style={spikeStyles.button}
            disabled={busy}
            onPress={() => void run(scenario)}
          >
            <Text style={spikeStyles.buttonText}>{scenario.title}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={spikeStyles.button} onPress={() => setLines([])}>
          <Text style={spikeStyles.buttonText}>Clear</Text>
        </TouchableOpacity>
      </View>
      {lines.map((line, index) => (
        <Text
          key={index}
          style={[styles.line, line.ok === true && styles.ok, line.ok === false && styles.bad]}
        >
          {line.ok === true ? '✓ ' : line.ok === false ? '✗ ' : ''}
          {line.text}
        </Text>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  buttons: { gap: space.xs },
  line: { fontSize: 12, color: colors.ink, fontFamily: 'monospace' },
  ok: { color: '#1b7f3b' },
  bad: { color: '#b3261e', fontWeight: '700' },
});
