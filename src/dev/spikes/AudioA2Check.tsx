import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Modal, Platform, Pressable, SafeAreaView, Share, StyleSheet, Text, View } from 'react-native';
import { createCatalogue } from '../../audio/catalogue';
import { createExpoEngine, AUDIO_MODE } from '../../audio/expoEngine';
import { createAudioManager, type AudioManager } from '../../audio/manager';
import type { SoundKind, SoundOrigin } from '../../audio/settings';
import { useData } from '../../data/store';
import { SoundScreen } from '../../features/sound/SoundScreen';
import { useApplyChildSound } from '../../features/sound/useApplyChildSound';
import { useAudioLifecycle } from '../../features/sound/useAudioLifecycle';
import { colors, space } from '../../ui/theme';
import {
  NO_RESUME_TESTS,
  PRODUCTION_STRATEGY,
  buildReport,
  decideNoResume,
  decideRapidReplace,
  meetsNoResumeRequirement,
  meetsRapidReplaceRequirement,
  passesInARow,
} from './audioA2/protocol';
import { getLog, log, observations, runs, subscribe, version, clearAll } from './audioA2/log';
import { Row, Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer panel and its test tones must not be in a normal build. */
export const AUDIO_A2_PANEL = 'AUDIO_A2_PANEL';

const SHORT_IDS = [1, 2, 3, 4, 5, 6].map((n) => `dev.narrator.word.tone-${n}`);
const CHARACTER_ID = 'dev.gajju.reaction.tone-char';
const LONG_ID = 'dev.narrator.prompt.tone-long';
/** Developer tones, never production audio. The ids are only meaningful in this panel's own catalogue. */
const DEV_CATALOGUE = createCatalogue({
  [SHORT_IDS[0]]: { source: require('../../../assets/spikes/spike-a0-tone-short-1.wav') },
  [SHORT_IDS[1]]: { source: require('../../../assets/spikes/spike-a0-tone-short-2.wav') },
  [SHORT_IDS[2]]: { source: require('../../../assets/spikes/spike-a0-tone-short-3.wav') },
  [SHORT_IDS[3]]: { source: require('../../../assets/spikes/spike-a0-tone-short-4.wav') },
  [SHORT_IDS[4]]: { source: require('../../../assets/spikes/spike-a0-tone-short-5.wav') },
  [SHORT_IDS[5]]: { source: require('../../../assets/spikes/spike-a0-tone-short-6.wav') },
  [CHARACTER_ID]: { source: require('../../../assets/spikes/spike-a0-tone-short-2.wav') },
  [LONG_ID]: { source: require('../../../assets/spikes/spike-a0-tone-long.wav') },
});

const WATCH_SECONDS = 60;
/** Whether the 60 s watch is running, and whether a clip played during it. */
const watch = { active: false, played: false };
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Phase = 'idle' | 'armed' | 'interrupted' | 'watching' | 'done';

/**
 * Milestone 4, phase A2 device check. It drives the PRODUCTION AudioManager and the production engine adapter with
 * developer-only tones, so the same code that will serve children is the code that is tested on the phone. Developer
 * tools only; never in a normal build. Plan: docs/MILESTONE_4_A2_PLAN.md section 7.
 */
export function AudioA2Check() {
  const [releaseSession, setReleaseSession] = useState(false);
  const manager: AudioManager = useMemo(
    () =>
      createAudioManager({
        engine: createExpoEngine({ releaseSessionAfterClip: releaseSession }),
        catalogue: DEV_CATALOGUE,
        onLog: (kind, text) => log(kind, text),
      }),
    [releaseSession],
  );
  useEffect(() => () => manager.dispose(), [manager]);
  useAudioLifecycle(manager);
  useApplyChildSound(manager, (ok) =>
    log('settings', ok ? 'child settings applied' : 'READ FAILED: defaults used'),
  );

  const profiles = useData((s) => s.profiles);
  const activeChildId = useData((s) => s.activeChildId);
  const chooseChild = useData((s) => s.chooseChild);

  const [test, setTest] = useState<(typeof NO_RESUME_TESTS)[number]>('T7');
  const [phase, setPhase] = useState<Phase>('idle');
  const [watchLeft, setWatchLeft] = useState(0);
  const [outcome, setOutcome] = useState('');
  const [session, setSession] = useState({ test: 'T7', baseInterruptions: 0, baseUnrequested: 0 });
  const [lastRequest, setLastRequest] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSound, setShowSound] = useState(false);
  const [, setRevision] = useState(0);

  useSyncExternalStore(subscribe, version);
  const snapshot = useSyncExternalStore(
    (listener) => manager.subscribe(listener),
    () => manager.getSnapshot().playing,
  );
  const stats = manager.getStats();

  // Sound during the watch is remembered by a subscription (a callback, not render state).
  useEffect(() => {
    const unsubscribe = manager.subscribe((now) => {
      if (watch.active && now.playing !== null && !watch.played) {
        watch.played = true;
        log('flag', 'A clip is playing during the watch: it started again after the interruption');
      }
    });
    return () => {
      unsubscribe();
    };
  }, [manager]);
  // An interruption of the playing tone moves the guided test on (derived, not stored).
  const shownPhase: Phase =
    phase === 'armed' && stats.interruptions > session.baseInterruptions ? 'interrupted' : phase;

  // The 60 s watch after "Interruption is over", then the verdict from the manager's own counters.
  useEffect(() => {
    if (phase !== 'watching') return;
    const timer = setTimeout(() => {
      if (watchLeft > 1) {
        setWatchLeft(watchLeft - 1);
        return;
      }
      setWatchLeft(0);
      const now = manager.getStats();
      const decision = decideNoResume({
        interruptions: now.interruptions - session.baseInterruptions,
        unrequested: now.unrequested - session.baseUnrequested,
        playingDuringWatch: watch.played,
      });
      if (decision !== 'INCONCLUSIVE') {
        const repeat = runs.filter((r) => r.test === session.test).length + 1;
        runs.push({
          test: session.test,
          strategy: PRODUCTION_STRATEGY,
          repeat,
          verdict: decision,
          unrequested: now.unrequested - session.baseUnrequested,
          note: 'recorded automatically from the manager counters',
        });
      }
      const text =
        decision === 'INCONCLUSIVE'
          ? 'INCONCLUSIVE: no playing tone was interrupted, so nothing was recorded. Run the test again.'
          : `${decision} recorded for ${session.test} (production manager, ${PRODUCTION_STRATEGY}).`;
      log('result', `${session.test}: ${text}`);
      watch.active = false;
      setOutcome(text);
      setPhase('done');
      setRevision((n) => n + 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [phase, watchLeft, session, manager]);

  const request = (assetId: string, kind: SoundKind, origin: SoundOrigin = 'tap') => {
    const ok = manager.play(assetId, { kind, origin });
    const text = `${kind} ${origin} -> ${ok ? 'accepted' : 'blocked or unavailable (silent)'}`;
    setLastRequest(text);
    log('request', `${assetId}: ${text}`);
  };

  const startTest = () => {
    const now = manager.getStats();
    setSession({ test, baseInterruptions: now.interruptions, baseUnrequested: now.unrequested });
    watch.active = false;
    watch.played = false;
    setOutcome('');
    setWatchLeft(0);
    setPhase('armed');
    log('note', `TEST START ${test} (${PRODUCTION_STRATEGY}, production manager)`);
    request(LONG_ID, 'narration');
  };

  const interruptionOver = () => {
    log('note', `interruption over (owner): watching ${WATCH_SECONDS} s`);
    watch.active = true;
    setPhase('watching');
    setWatchLeft(WATCH_SECONDS);
  };

  const cancelTest = () => {
    manager.stop('test cancelled');
    setPhase('idle');
    setWatchLeft(0);
  };

  /** T16: 20 requests 60 ms apart; afterwards exactly the last clip may finish, once. */
  const rapidReplace = async () => {
    setBusy(true);
    const before = manager.getStats();
    log('note', 'T16 start: 20 rapid requests');
    for (let i = 0; i < 20; i += 1) {
      manager.play(SHORT_IDS[i % SHORT_IDS.length], { kind: 'narration' });
      await wait(60);
    }
    await wait(4500);
    const after = manager.getStats();
    const decision = decideRapidReplace({
      requests: after.accepted - before.accepted,
      finished: after.finished - before.finished,
      unrequested: after.unrequested - before.unrequested,
      stillPlaying: manager.getSnapshot().playing !== null,
    });
    const text = `T16 ${decision}: accepted ${after.accepted - before.accepted}, finished ${after.finished - before.finished}, unrequested ${after.unrequested - before.unrequested}, stale events ignored ${after.ignoredEvents - before.ignoredEvents}`;
    log('result', text);
    if (decision !== 'INCONCLUSIVE') {
      runs.push({
        test: 'T16',
        strategy: PRODUCTION_STRATEGY,
        repeat: runs.filter((r) => r.test === 'T16').length + 1,
        verdict: decision,
        unrequested: after.unrequested - before.unrequested,
        note: text,
      });
    }
    setOutcome(text);
    setBusy(false);
    setRevision((n) => n + 1);
  };

  const focusSeries = async () => {
    setBusy(true);
    log(
      'note',
      `T17 focus: 5 short clips, other app playing music (release session after clip: ${releaseSession})`,
    );
    for (let i = 0; i < 5; i += 1) {
      request(SHORT_IDS[0], 'narration');
      await wait(2500);
    }
    setBusy(false);
  };

  const observe = (testName: string, text: string) => {
    observations.push({ test: testName, text, at: Date.now() });
    log('observation', `${testName}: ${text}`);
    setRevision((n) => n + 1);
  };

  const report = () =>
    buildReport({
      meta: {
        Phone: `${Platform.OS} ${Platform.Version}`,
        'Audio mode': JSON.stringify(AUDIO_MODE),
        Strategy: `${PRODUCTION_STRATEGY} (production manager)`,
        'Release session after each clip': String(releaseSession),
        'Manager settings': JSON.stringify(manager.getSettings()),
        'Manager stats': JSON.stringify(manager.getStats()),
        'Unavailable clips': manager.unavailableClips().join(', ') || 'none',
      },
      runs,
      observations,
      log: getLog(),
    });

  return (
    <Section
      title={`Audio A2 (${AUDIO_A2_PANEL})`}
      note="Milestone 4, phase A2. Developer-only tones through the PRODUCTION AudioManager. T7, T8, T9 need 3 of 3 each; T16 needs 3 passes."
    >
      <Row label="Strategy" value={`${PRODUCTION_STRATEGY} (production manager)`} />
      <Row label="Playing now" value={snapshot ?? 'nothing'} />
      <Row
        label="Requests / accepted / blocked"
        value={`${stats.requests} / ${stats.accepted} / ${stats.blocked}`}
      />
      <Row
        label="Finished / interruptions / stops"
        value={`${stats.finished} / ${stats.interruptions} / ${stats.stops}`}
      />
      <Row label="Unrequested sounds" value={String(stats.unrequested)} />
      <Row label="Stale events ignored" value={String(stats.ignoredEvents)} />
      <Row label="Settings in force" value={JSON.stringify(manager.getSettings())} />

      <Text style={styles.heading}>Child (settings are per child; switching must be silent)</Text>
      <View style={spikeStyles.buttons}>
        {profiles.map((p) => (
          <Chip
            key={p.id}
            label={p.nickname}
            selected={p.id === activeChildId}
            onPress={() => void chooseChild(p.id)}
          />
        ))}
      </View>
      <View style={spikeStyles.buttons}>
        <Btn label="Open the Sound screen" onPress={() => setShowSound(true)} />
      </View>

      <Text style={styles.heading}>Requests (gated by this child&apos;s settings)</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Narration tone" onPress={() => request(SHORT_IDS[0], 'narration')} />
        <Btn label="Character tone" onPress={() => request(CHARACTER_ID, 'character')} />
        <Btn label="Automatic narration" onPress={() => request(SHORT_IDS[0], 'narration', 'auto')} />
        <Btn label="Stop" onPress={() => manager.stop('button')} />
        <Btn
          label="Sequence of 3"
          onPress={() =>
            manager.playSequence([
              { assetId: SHORT_IDS[0], kind: 'narration' },
              { assetId: SHORT_IDS[1], kind: 'narration' },
              { assetId: SHORT_IDS[2], kind: 'narration' },
            ])
          }
        />
        <Btn label="Missing clip" onPress={() => request('dev.narrator.word.missing', 'narration')} />
      </View>
      {lastRequest ? <Text style={styles.note}>Last request: {lastRequest}</Text> : null}

      <Text style={styles.heading}>T7 call, T8 alarm, T9 other-app audio (guided)</Text>
      <Text style={styles.note}>
        1) Choose the test. 2) Start test: a 20 s tone plays. 3) Within 10 s cause the interruption (call,
        alarm, other app, headphones, Home, lock). 4) When it is over press &quot;Interruption is over&quot;
        and do nothing for 60 s. The result is recorded for you. Three passes in a row are needed per test.
      </Text>
      <View style={spikeStyles.buttons}>
        {NO_RESUME_TESTS.map((t) => (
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
          label={`Start test ${test}`}
          disabled={phase === 'armed' || phase === 'interrupted' || phase === 'watching'}
          onPress={startTest}
        />
        <Btn
          label="Interruption is over"
          disabled={phase !== 'armed' && phase !== 'interrupted'}
          onPress={interruptionOver}
        />
        <Btn
          label="Cancel test"
          disabled={shownPhase === 'idle' || shownPhase === 'done'}
          onPress={cancelTest}
        />
      </View>
      <Text style={styles.banner}>
        {shownPhase === 'idle' && 'Ready.'}
        {shownPhase === 'armed' && 'Tone playing. Now cause the interruption.'}
        {shownPhase === 'interrupted' &&
          'Interruption detected. When it is over, come back and press "Interruption is over".'}
        {shownPhase === 'watching' && `Watching: do nothing. ${watchLeft} s left.`}
        {shownPhase === 'done' && outcome}
      </Text>
      {NO_RESUME_TESTS.map((t) => (
        <Row key={t} label={`${t} passes in a row`} value={`${passesInARow(runs, t)} / 3`} />
      ))}
      <Row label="No-resume requirement" value={meetsNoResumeRequirement(runs) ? 'MET' : 'not yet'} />

      <Text style={styles.heading}>T16 rapid source replacement</Text>
      <View style={spikeStyles.buttons}>
        <Btn
          label={busy ? 'Running...' : 'Run T16 (20 rapid requests)'}
          disabled={busy}
          onPress={() => void rapidReplace()}
        />
      </View>
      <Row
        label="T16 passes in a row"
        value={`${passesInARow(runs, 'T16')} / 3 ${meetsRapidReplaceRequirement(runs) ? '(MET)' : ''}`}
      />

      <Text style={styles.heading}>T17 audio focus: music in another app returns promptly (about 1 s)</Text>
      <View style={spikeStyles.buttons}>
        <Chip
          label={`Release session after clip: ${releaseSession ? 'ON' : 'off'}`}
          selected={releaseSession}
          onPress={() => setReleaseSession((v) => !v)}
        />
        <Btn label="Play 5 clips" disabled={busy} onPress={() => void focusSeries()} />
      </View>
      <View style={spikeStyles.buttons}>
        <Btn
          label="Music back to full volume within about 1 s: YES"
          onPress={() => observe('T17', `YES (release session after clip: ${releaseSession})`)}
        />
        <Btn
          label="NO / slow"
          onPress={() => observe('T17', `NO or slow (release session after clip: ${releaseSession})`)}
        />
      </View>

      <Text style={styles.heading}>Hardware (only if you have it)</Text>
      <View style={spikeStyles.buttons}>
        <Btn
          label="Headphones unplugged during a tone: stayed silent"
          onPress={() => observe('T18 headphones', 'tone stopped and stayed silent')}
        />
        <Btn
          label="Bluetooth disconnected: stayed silent"
          onPress={() => observe('T18 bluetooth', 'tone stopped and stayed silent')}
        />
        <Btn label="It resumed" onPress={() => observe('T18', 'IT RESUMED (failure)')} />
      </View>

      <Text style={styles.heading}>Report</Text>
      <View style={spikeStyles.buttons}>
        <Btn label="Share report" onPress={() => void Share.share({ message: report() })} />
        <Btn label="Clear all" onPress={clearAll} />
      </View>
      {getLog()
        .slice(-12)
        .map((line, index) => (
          <Text key={`${index}-${line}`} style={[styles.logLine, / FLAG /.test(line) && styles.flag]}>
            {line}
          </Text>
        ))}

      <Modal visible={showSound} animationType="slide" onRequestClose={() => setShowSound(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalBar}>
            <Btn label="Close the Sound screen" onPress={() => setShowSound(false)} />
          </View>
          <SoundScreen />
        </SafeAreaView>
      </Modal>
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
  modal: { flex: 1, backgroundColor: colors.background },
  modalBar: { padding: space.sm },
});
