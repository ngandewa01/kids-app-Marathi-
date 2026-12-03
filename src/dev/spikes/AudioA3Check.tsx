import { useEffect, useState, useSyncExternalStore } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { createExpoEngine } from '../../audio/expoEngine';
import { createAudioManager, type AudioManager } from '../../audio/manager';
import { setAudioManagerForTests } from '../../features/sound/audioRuntime';
import { colors, space } from '../../ui/theme';
import { describeSummary, summariseTimings, type Timing } from './audioA3/protocol';
import { PILOT_TONE_IDS, PILOT_TONE_MARKER, pilotToneCatalogue } from './audioA3/pilotTones';
import { Row, Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer panel and its pilot tones must not be in a normal build. */
export const AUDIO_A3_PANEL = 'AUDIO_A3_PANEL';

// Module level, so what was heard survives leaving the panel and walking through the lessons.
const timings: Timing[] = [];
const entries: string[] = [];
const listeners = new Set<() => void>();
const bump = () => listeners.forEach((l) => l());
const stamp = () => new Date().toISOString().slice(11, 23);
const note = (kind: string, text: string) => {
  entries.push(`${stamp()} ${kind.toUpperCase()} ${text}`);
  if (entries.length > 1500) entries.splice(0, entries.length - 1500);
  bump();
};
let installed: AudioManager | null = null;

/**
 * Milestone 4, phase A3, device check. Installs a manager whose catalogue holds the 28 pilot ids backed by DEVELOPER TONES,
 * so the real lesson screens show their speaker buttons and answer reactions on the phone. Nothing here is production audio.
 * The lessons use the child's real saved sound settings. Developer tools only. Plan: docs/MILESTONE_4_A3_PLAN.md 6.3, 6.4.
 */
export function AudioA3Check() {
  const [on, setOn] = useState(installed !== null);
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => entries.length + timings.length,
  );

  useEffect(() => () => bump(), []);

  const install = () => {
    const manager = createAudioManager({
      engine: createExpoEngine(),
      catalogue: pilotToneCatalogue(),
      onLog: (kind, text) => note(kind, text),
      onTiming: (e) => {
        timings.push(e);
        note(
          'timing',
          `${e.assetIds.length} clip(s), ${e.totalMs} ms, ${e.completed ? 'to the end' : 'cut short'}`,
        );
      },
    });
    setAudioManagerForTests(manager);
    installed = manager;
    setOn(true);
    note(
      'note',
      `developer tones installed as the ${PILOT_TONE_IDS.length} pilot clips (${PILOT_TONE_MARKER})`,
    );
  };
  const remove = () => {
    setAudioManagerForTests(null);
    installed = null;
    setOn(false);
    note('note', 'developer tones removed: lessons are silent again');
  };

  const summary = summariseTimings(timings);
  const stats = installed?.getStats();
  const report = () =>
    [
      'A3 LESSON AUDIO DEVICE REPORT (developer-only; the real lesson screens with developer tones as the 28 pilot clips)',
      '',
      `Tones installed: ${on}`,
      `Manager settings (the last child's): ${JSON.stringify(installed?.getSettings() ?? null)}`,
      `Manager stats: ${JSON.stringify(stats ?? null)}`,
      `Unavailable clips: ${installed?.unavailableClips().join(', ') || 'none'}`,
      '',
      '== Sequences and thresholds (tones: the numbers only prove the measurement works) ==',
      ...describeSummary(summary),
      '',
      '== Not verified ==',
      '- Real voices, real durations and real naturalness: nothing is recorded or approved yet',
      '- iOS (no iOS device; NO iOS claim is made); headphones/Bluetooth unless tested; a second phone',
      '',
      `== Log (latest ${Math.min(entries.length, 250)} of ${entries.length}) ==`,
      ...entries.slice(-250),
    ].join('\n');

  return (
    <Section
      title={`Audio A3 (${AUDIO_A3_PANEL})`}
      note="Milestone 4, phase A3. Developer tones stand in for the 28 pilot clips so the real lesson screens can be tried. Not production audio."
    >
      <Row label="Pilot tones in lessons" value={on ? 'ON' : 'off'} />
      <View style={spikeStyles.buttons}>
        <Btn
          label={on ? 'Remove the tones' : 'Install the tones (28 pilot ids)'}
          onPress={on ? remove : install}
        />
      </View>
      <Text style={styles.note}>
        With the tones ON, open the Numbers 1 or Colours 1 lesson from the child side: each step shows a
        speaker button; tapping a card, an explore cell or an answer plays a tone, and answers add a different
        tone (Gajju). The lessons follow the child&apos;s saved sound settings (parent Sound screen via the A2
        panel). Other lessons stay silent. Answers outside these two lessons&apos; own words have no word
        tone, only a reaction.
      </Text>
      {stats ? (
        <>
          <Row
            label="Requests / accepted / blocked"
            value={`${stats.requests} / ${stats.accepted} / ${stats.blocked}`}
          />
          <Row
            label="Finished / interruptions / stops"
            value={`${stats.finished} / ${stats.interruptions} / ${stats.stops}`}
          />
          <Row label="Unrequested / failures" value={`${stats.unrequested} / ${stats.failures}`} />
        </>
      ) : null}
      {describeSummary(summary).map((line) => (
        <Text key={line} style={styles.note}>
          {line}
        </Text>
      ))}
      <View style={spikeStyles.buttons}>
        <Btn label="Share report" onPress={() => void Share.share({ message: report() })} />
        <Btn
          label="Clear what was heard"
          onPress={() => {
            timings.length = 0;
            entries.length = 0;
            bump();
          }}
        />
      </View>
      {entries.slice(-10).map((line, i) => (
        <Text key={`${i}-${line}`} style={styles.log}>
          {line}
        </Text>
      ))}
    </Section>
  );
}

function Btn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={spikeStyles.button} onPress={onPress}>
      <Text style={spikeStyles.buttonText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 12, color: colors.muted },
  log: { fontSize: 10, color: colors.ink, marginTop: space.xs / 3 },
});
