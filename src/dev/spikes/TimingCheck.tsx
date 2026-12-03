import { useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { BUDGET_MS, samples, withinBudget } from '../timing';
import { Row, Section, spikeStyles } from './Section';
import { loadToShellMs } from './startup';

/** Marker for check:bundle: this developer panel must not be in a normal build. */
export const LESSON_TIMING_PANEL = 'LESSON_TIMING_PANEL';

const verdict = (ms: number | null, budget: number) =>
  ms === null ? '—' : `${ms} ms (budget ${budget}) ${withinBudget(ms, budget) ? 'OK' : 'OVER'}`;
const list = (values: number[], budget: number) =>
  values.length === 0 ? '—' : values.map((ms) => `${ms}${withinBudget(ms, budget) ? '' : '!'}`).join(', ');

/**
 * The Milestone 3 C4 speed budgets, measured on the phone. Use the app as a child would, then come
 * back here and press Refresh. A number followed by "!" is over its budget.
 */
export function TimingCheck() {
  const [, refresh] = useState(0);
  return (
    <Section
      title="Speed (Milestone 3, C4)"
      note="Close the app completely and open it, then tap Learn, then a lesson, then come back here and refresh. Do the whole thing three times, closing the app each time."
    >
      <Row
        label="Code loaded → child's home screen"
        value={verdict(loadToShellMs(), BUDGET_MS.firstScreen)}
      />
      <Row label="Learn tap → lessons (all taps)" value={list(samples.learnToList, BUDGET_MS.learnToList)} />
      <Row
        label="Lesson tap → first step (all taps)"
        value={list(samples.lessonOpen, BUDGET_MS.lessonOpen)}
      />
      <Text style={{ fontSize: 12 }}>
        Budgets: home screen under {BUDGET_MS.firstScreen} ms, lessons under {BUDGET_MS.learnToList} ms, first
        step under {BUDGET_MS.lessonOpen} ms. The first Learn tap also loads the content code, so note it
        separately.
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        style={spikeStyles.button}
        onPress={() => refresh((n) => n + 1)}
      >
        <Text style={spikeStyles.buttonText}>Refresh</Text>
      </TouchableOpacity>
    </Section>
  );
}
