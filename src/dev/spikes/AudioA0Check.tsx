import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AppState, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import {
  clearAllPreloadedSources,
  createAudioPlayer,
  preload,
  setAudioModeAsync,
  setIsAudioActiveAsync,
} from 'expo-audio';
import { colors, space } from '../../ui/theme';
import {
  clearLog,
  getCounters,
  getEntries,
  log,
  resetCounters,
  subscribe,
  formatTime,
} from './audioA0/eventLog';
import {
  createGuardedPlayer,
  STRATEGIES,
  type AudioApi,
  type PlayerLike,
  type Strategy,
} from './audioA0/guardedPlayer';
import {
  addSample,
  buildReport,
  clearResults,
  config,
  decideVerdict,
  passesInARow,
  runs,
  series,
  type Verdict,
} from './audioA0/results';
import { describe as describeStats, drift, summarize } from './audioA0/stats';
import { Row, Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer panel and its test tones must not be in a normal build. */
export const AUDIO_A0_PANEL = 'AUDIO_A0_PANEL';

const SHORT = [
  require('../../../assets/spikes/spike-a0-tone-short-1.wav'),
  require('../../../assets/spikes/spike-a0-tone-short-2.wav'),
  require('../../../assets/spikes/spike-a0-tone-short-3.wav'),
  require('../../../assets/spikes/spike-a0-tone-short-4.wav'),
  require('../../../assets/spikes/spike-a0-tone-short-5.wav'),
  require('../../../assets/spikes/spike-a0-tone-short-6.wav'),
] as const;
const LONG = require('../../../assets/spikes/spike-a0-tone-long.wav');

/** The audio configuration under test (decision D5): duck other audio, respect the iOS silent switch, no background playback. */
const AUDIO_MODE = {
  playsInSilentMode: false,
  interruptionMode: 'duckOthers',
  shouldPlayInBackground: false,
  allowsRecording: false,
  shouldRouteThroughEarpiece: false,
} as const;

const CONDITIONS = ['normal', 'airplane', 'headphones'] as const;
const RUN_TESTS = ['T7', 'T8', 'T9', 'T10', 'T11', 'T12', 'T13'] as const;
const WATCH_SECONDS = 60;

const api: AudioApi = {
  createPlayer: () => createAudioPlayer(null, { updateInterval: 100 }) as unknown as PlayerLike,
  setActive: (active) => setIsAudioActiveAsync(active),
  now: () => performance.now(),
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Milestone 4, phase A0: what does expo-audio really do on this phone, and can the guard make
 * "never resume by itself" hold? Developer tools only. See docs/MILESTONE_4_A0_PLAN.md (tests T1 to T19).
 */
export function AudioA0Check() {
  const [strategy, setStrategy] = useState<Strategy>(config.strategy as Strategy);
  const [condition, setCondition] = useState<(typeof CONDITIONS)[number]>(
    config.condition as (typeof CONDITIONS)[number],
  );
  const [test, setTest] = useState<(typeof RUN_TESTS)[number]>('T7');
  const [busy, setBusy] = useState<string | null>(null);
  const [watchLeft, setWatchLeft] = useState(0);
  /** The guided interruption test: armed (tone playing), interrupted, watching (60 s), done. */
  const [phase, setPhase] = useState<'idle' | 'armed' | 'interrupted' | 'watching' | 'done'>('idle');
  const [outcome, setOutcome] = useState('');
  /** The test, strategy and condition the run STARTED with: changing the chips later must not change what gets recorded. */
  const [session, setSession] = useState({
    test: 'T7' as string,
    strategy: 'S1' as string,
    condition: 'normal' as string,
  });
  const [tick, setTick] = useState(0);

  const entries = useSyncExternalStore(subscribe, getEntries);
  const counters = useSyncExternalStore(subscribe, () => JSON.stringify(getCounters()));
  const counts = JSON.parse(counters) as ReturnType<typeof getCounters>;

  const guard = useMemo(
    () =>
      createGuardedPlayer(api, () => config.strategy as Strategy, {
        onLatency: (ms) => {
          if (config.seriesKey) addSample(`${config.seriesKey} [${config.condition}]`, ms);
          setTick((n) => n + 1);
        },
        onEnded: () => setTick((n) => n + 1),
        onInterrupted: () => setPhase((p) => (p === 'armed' ? 'interrupted' : p)),
      }),
    [],
  );

  // The audio mode under test, the app state, and leaving the panel (T12, T13).
  useEffect(() => {
    void setAudioModeAsync(AUDIO_MODE).then(
      () => log('note', `audio mode set: ${JSON.stringify(AUDIO_MODE)}`),
      (error: unknown) => log('note', `setAudioModeAsync failed: ${String(error)}`),
    );
    const sub = AppState.addEventListener('change', (state) => {
      log('app', `app state: ${state}`);
      if (state !== 'active') guard.interrupt(`app went to ${state}`);
    });
    return () => {
      sub.remove();
      log('note', 'panel closed: stopping and releasing the player (T13)');
      guard.release('panel closed');
    };
  }, [guard]);

  // The 60 s watch after "Interruption is over". At the end the verdict comes from the counters and is recorded automatically.
  useEffect(() => {
    if (phase !== 'watching') return;
    const timer = setTimeout(() => {
      if (watchLeft > 1) {
        setWatchLeft(watchLeft - 1);
        return;
      }
      setWatchLeft(0);
      const counters = getCounters();
      const decision = decideVerdict(counters);
      if (decision !== 'INCONCLUSIVE') {
        const repeat =
          runs.filter((r) => r.test === session.test && r.strategy === session.strategy).length + 1;
        runs.push({
          test: session.test,
          strategy: session.strategy,
          condition: session.condition,
          repeat,
          verdict: decision,
          unrequested: counters.unrequestedPlays,
          note: 'recorded automatically from the log',
        });
      }
      const text =
        decision === 'INCONCLUSIVE'
          ? 'INCONCLUSIVE: the tone was never interrupted, so nothing was recorded. Run the test again.'
          : `${decision} recorded for ${session.test} with ${session.strategy} (unrequested sounds: ${counters.unrequestedPlays}).`;
      log('note', `TEST RESULT ${session.test} ${session.strategy}: ${text}`);
      setOutcome(text);
      setPhase('done');
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, watchLeft, session]);

  const playShort = async (index: number, key: string) => {
    config.seriesKey = key;
    await guard.play(SHORT[index], `short-${index + 1}`);
  };

  const latencyRun = async (kind: 'preloaded' | 'cold') => {
    if (kind === 'preloaded') {
      await preload(SHORT[0]);
    } else {
      guard.release('cold clip test');
      await clearAllPreloadedSources();
    }
    await playShort(0, kind === 'preloaded' ? 'T1 preloaded' : 'T2 cold');
  };

  const auto = async (name: string, body: () => Promise<void>) => {
    setBusy(name);
    try {
      await body();
    } finally {
      setBusy(null);
      setTick((n) => n + 1);
    }
  };

  const rapid = () =>
    auto('T3 rapid taps', async () => {
      resetCounters();
      for (let i = 0; i < 10; i += 1) {
        await guard.play(SHORT[i % 6], `rapid-${i + 1}`);
        await wait(200);
      }
      await wait(1500);
      log('note', 'T3 done: 10 plays in about 2 s; listen for any doubled sound');
    });

  const duckSeries = () =>
    auto('T5 ducking', async () => {
      for (let i = 0; i < 5; i += 1) {
        await guard.play(SHORT[0], `duck-${i + 1}`);
        await wait(4000);
      }
    });

  const repetition = () =>
    auto('T15 repetition', async () => {
      const key = `T15 repetition [${config.condition}]`;
      series.delete(key);
      const start = performance.now();
      for (let i = 0; i < 200; i += 1) {
        config.seriesKey = 'T15 repetition';
        await guard.play(SHORT[i % 6], `rep-${i + 1}`);
        await wait(150);
        guard.stop('repetition');
        await wait(30);
      }
      log('note', `T15 done: 200 plays in ${Math.round((performance.now() - start) / 1000)} s`);
    });

  const playLong = async () => {
    resetCounters();
    config.seriesKey = null;
    await guard.play(LONG, 'long-20s');
  };

  /** Step 1 of a guided interruption test: start the tone and wait for the interruption. */
  const startTest = async () => {
    setOutcome('');
    setWatchLeft(0);
    setSession({ test, strategy, condition });
    setPhase('armed');
    log('note', `TEST START ${test} ${strategy}: play the tone, then cause the interruption`);
    await playLong();
  };

  /** Step 3: the owner says the interruption is over; now watch for 60 s for any sound nobody asked for. */
  const interruptionOver = () => {
    log('note', `interruption over (owner): watching ${WATCH_SECONDS} s`);
    setPhase('watching');
    setWatchLeft(WATCH_SECONDS);
  };

  const cancelTest = () => {
    guard.stop('test cancelled');
    log('note', 'test cancelled');
    setPhase('idle');
    setWatchLeft(0);
  };

  const record = (verdict: Verdict) => {
    const repeat = runs.filter((r) => r.test === test && r.strategy === strategy).length + 1;
    const unrequested = getCounters().unrequestedPlays;
    runs.push({
      test,
      strategy,
      condition,
      repeat,
      verdict,
      unrequested,
      note: unrequested > 0 && verdict === 'PASS' ? 'WARNING: sound was flagged but PASS recorded' : '',
    });
    log('note', `recorded ${test} ${strategy} #${repeat}: ${verdict} (unrequested ${unrequested})`);
    setTick((n) => n + 1);
  };

  const report = () =>
    buildReport({
      meta: {
        Phone: `${Platform.OS} ${Platform.Version}`,
        'Audio mode': JSON.stringify(AUDIO_MODE),
        Strategy: strategy,
        Condition: condition,
        Time: formatTime(Date.now()),
      },
      entries,
      strategies: STRATEGIES,
    });

  const repetitionSeries = series.get(`T15 repetition [${condition}]`) ?? [];
  const repetitionDrift = drift(repetitionSeries);
  void tick;

  return (
    <Section
      title={`Audio A0 (${AUDIO_A0_PANEL})`}
      note="Milestone 4, phase A0. Developer-only synthetic tones; no speech. Follow docs/MILESTONE_4_A0_PLAN.md, tests T1 to T19."
    >
      <Row label="Audio mode under test" value="duckOthers, silent switch respected" />
      <Row label="Unrequested sounds (this run)" value={String(counts.unrequestedPlays)} />
      <Row label="Interruptions detected (this run)" value={String(counts.interruptions)} />
      <Row
        label="Watching for unrequested sound"
        value={watchLeft > 0 ? `${watchLeft} s left` : 'not watching'}
      />

      <Text style={styles.label}>Strategy (S4 is not implemented: it needs the owner approval)</Text>
      <View style={spikeStyles.buttons}>
        {STRATEGIES.map((s) => (
          <Chip
            key={s}
            label={s}
            selected={s === strategy}
            onPress={() => {
              config.strategy = s;
              setStrategy(s);
            }}
          />
        ))}
      </View>
      <Text style={styles.label}>Condition (tag for the numbers)</Text>
      <View style={spikeStyles.buttons}>
        {CONDITIONS.map((c) => (
          <Chip
            key={c}
            label={c}
            selected={c === condition}
            onPress={() => {
              config.condition = c;
              setCondition(c);
            }}
          />
        ))}
      </View>

      <Text style={styles.heading}>T1 / T2 latency (tap about 20 times each)</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Play short, preloaded" onPress={() => void latencyRun('preloaded')} />
        <Btn label="Play short, cold" onPress={() => void latencyRun('cold')} />
      </View>
      {[...series.entries()]
        .filter(([key]) => key.startsWith('T1') || key.startsWith('T2'))
        .map(([key, values]) => (
          <Row key={key} label={key} value={describeStats(summarize(values))} />
        ))}

      <Text style={styles.heading}>T3 to T6 playing, replacing, ducking</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Rapid x10" disabled={!!busy} onPress={() => void rapid()} />
        <Btn label="Replay (long)" onPress={() => void playLong()} />
        <Btn label="Duck test: 5 clips" disabled={!!busy} onPress={() => void duckSeries()} />
        <Btn label="Stop" onPress={() => guard.stop('button')} />
      </View>

      <Text style={styles.heading}>
        T7 to T13 interruption tests (guided; the result is recorded for you)
      </Text>
      <Text style={styles.note}>
        1) Choose the test below. 2) Press Start test; a 20 s tone plays. 3) Within the first 10 seconds cause
        the interruption (call, alarm, other app, headphones, Home, lock). 4) When it is over (call ended,
        alarm dismissed, music stopped) come back here and press &quot;Interruption is over&quot;. 5) Do
        nothing for 60 seconds. The result is recorded automatically. Three passes in a row are needed per
        test and strategy.
      </Text>
      <View style={spikeStyles.buttons}>
        {RUN_TESTS.map((t) => (
          <Chip
            key={t}
            label={t}
            selected={t === test}
            onPress={() => {
              if (phase === 'idle' || phase === 'done') setTest(t);
            }}
          />
        ))}
      </View>
      <View style={spikeStyles.buttons}>
        <Btn
          label={`Start test ${test} (${strategy})`}
          disabled={phase === 'armed' || phase === 'interrupted' || phase === 'watching'}
          onPress={() => void startTest()}
        />
        <Btn
          label="Interruption is over"
          disabled={phase !== 'armed' && phase !== 'interrupted'}
          onPress={interruptionOver}
        />
        <Btn label="Cancel test" disabled={phase === 'idle' || phase === 'done'} onPress={cancelTest} />
      </View>
      <Text style={styles.banner}>
        {phase === 'idle' && 'Ready. Choose a test and press Start test.'}
        {phase === 'armed' && 'Tone playing. Now cause the interruption.'}
        {phase === 'interrupted' &&
          'Interruption detected. When it is over, come back and press "Interruption is over".'}
        {phase === 'watching' && `Watching: do nothing. ${watchLeft} s left.`}
        {phase === 'done' && outcome}
      </Text>
      <Row label={`${test} ${strategy} passes in a row`} value={`${passesInARow(test, strategy)} / 3`} />
      <Text style={styles.note}>Manual record, only if you saw something the log did not:</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Record PASS" onPress={() => record('PASS')} />
        <Btn label="Record FAIL" onPress={() => record('FAIL')} />
      </View>

      <Text style={styles.heading}>T15 repetition (200 plays, 6 clips)</Text>
      <View style={spikeStyles.buttons}>
        <Btn
          label={busy === 'T15 repetition' ? 'Running...' : 'Run 200 plays'}
          disabled={!!busy}
          onPress={() => void repetition()}
        />
      </View>
      {repetitionSeries.length > 0 ? (
        <Row label="T15 latency" value={describeStats(summarize(repetitionSeries))} />
      ) : null}
      {repetitionDrift ? (
        <Row
          label="First 50 vs last 50 (median)"
          value={`${repetitionDrift.first.median} vs ${repetitionDrift.last.median} ms (${repetitionDrift.within20Percent ? 'within 20%' : 'OVER 20%'})`}
        />
      ) : null}

      <Text style={styles.heading}>Report</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Share report" onPress={() => void Share.share({ message: report() })} />
        <Btn
          label="Clear all"
          onPress={() => {
            clearLog();
            clearResults();
            setTick((n) => n + 1);
          }}
        />
      </View>
      {entries.slice(-14).map((entry, index) => (
        <Text key={`${entry.at}-${index}`} style={[styles.logLine, entry.kind === 'flag' && styles.flag]}>
          {formatTime(entry.at)} {entry.kind} {entry.text}
        </Text>
      ))}
    </Section>
  );
}

function Btn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={[spikeStyles.button, disabled && { opacity: 0.4 }]}
      onPress={onPress}
    >
      <Text style={spikeStyles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipOn]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, selected && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: '900', color: colors.ink, marginTop: space.sm },
  label: { fontSize: 12, color: colors.muted },
  note: { fontSize: 12, color: colors.muted },
  banner: { fontSize: 15, fontWeight: '900', color: colors.ink, paddingVertical: space.sm },
  chip: {
    minHeight: 40,
    paddingHorizontal: space.md,
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: colors.muted,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontWeight: '800', color: colors.ink },
  chipTextOn: { color: '#FFFFFF' },
  logLine: { fontSize: 10, color: colors.ink },
  flag: { color: colors.danger, fontWeight: '900' },
});
