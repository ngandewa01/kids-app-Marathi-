import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import LottieView from 'lottie-react-native';
import { Row, Section, spikeStyles } from './Section';
import { summarizeFrames, type FrameStats } from './perf';
import { colors } from '../../ui/theme';

const BOUNCE = require('../../../assets/spikes/spike-bounce.json');
const RUN_MS = 5000;

type Scenario = { id: string; label: string; views: number; lotties: number };
const SCENARIOS: Scenario[] = [
  { id: 'idle', label: 'Idle', views: 0, lotties: 0 },
  { id: 'views', label: '40 animated views', views: 40, lotties: 0 },
  { id: 'heavy', label: '40 views + 6 Lottie', views: 40, lotties: 6 },
];

/**
 * A baseline for animation smoothness on a real phone. It runs each scenario for 5 seconds and
 * measures how evenly the JavaScript side produces frames. It does not measure the graphics
 * thread directly, so treat the numbers as a comparison between scenarios on one phone.
 */
export function PerfSpike() {
  const [running, setRunning] = useState<Scenario | null>(null);
  const [results, setResults] = useState<Record<string, FrameStats>>({});
  const intervals = useRef<number[]>([]);

  useEffect(() => {
    if (!running) return;
    intervals.current = [];
    let last = performance.now();
    let handle = 0;
    const tick = () => {
      const now = performance.now();
      intervals.current.push(now - last);
      last = now;
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    const finish = setTimeout(() => {
      cancelAnimationFrame(handle);
      setResults((previous) => ({ ...previous, [running.id]: summarizeFrames(intervals.current.slice(5)) }));
      setRunning(null);
    }, RUN_MS);
    return () => {
      cancelAnimationFrame(handle);
      clearTimeout(finish);
    };
  }, [running]);

  return (
    <Section title="Performance baseline" note="Run each scenario once on the phone, with nothing else open.">
      <View style={spikeStyles.buttons}>
        {SCENARIOS.map((scenario) => (
          <Pressable
            key={scenario.id}
            disabled={running !== null}
            style={[spikeStyles.button, running !== null && { opacity: 0.5 }]}
            onPress={() => setRunning(scenario)}
          >
            <Text style={spikeStyles.buttonText}>{scenario.label}</Text>
          </Pressable>
        ))}
      </View>
      {running ? <Stage scenario={running} /> : null}
      {running ? <Text style={styles.running}>Running {running.label} for 5 seconds…</Text> : null}
      {SCENARIOS.map((scenario) => {
        const stats = results[scenario.id];
        return (
          <Row
            key={scenario.id}
            label={scenario.label}
            value={
              stats
                ? `${stats.avgFps.toFixed(0)} fps · worst ${stats.worstFrameMs.toFixed(0)} ms · ${stats.slowFramePercent.toFixed(0)}% slow`
                : '—'
            }
          />
        );
      })}
    </Section>
  );
}

function Stage({ scenario }: { scenario: Scenario }) {
  return (
    <View style={styles.stage}>
      {Array.from({ length: scenario.views }, (_, index) => (
        <Spinner key={index} index={index} />
      ))}
      {Array.from({ length: scenario.lotties }, (_, index) => (
        <LottieView key={index} source={BOUNCE} autoPlay loop style={{ width: 60, height: 60 }} />
      ))}
    </View>
  );
}

function Spinner({ index }: { index: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: 900 + (index % 5) * 150 }), -1, true);
  }, [index, progress]);
  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 360}deg` }, { scale: 0.6 + progress.value * 0.5 }],
  }));
  return <Animated.View style={[styles.cell, style]} />;
}

const styles = StyleSheet.create({
  stage: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 8 },
  cell: { width: 26, height: 26, borderRadius: 6, backgroundColor: colors.brand },
  running: { fontSize: 13, color: colors.muted },
});
