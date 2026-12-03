import type { FlowStep, FlowTemplate, RunCondition } from '../content/curriculumSchema';

/**
 * Turning a lesson-flow template into the steps one lesson actually runs.
 *
 * Two kinds of skipping, both written in the template, neither in the screens:
 *  - minItems: decided when the lesson starts. A short lesson leaves out steps that need more
 *    items than it has (a 3-item lesson has no explore grid and no mixed practice).
 *  - runIf:    decided while the lesson runs. The review step runs only if the child made mistakes.
 */

/** The steps a lesson with this many items can run, in order. */
export function resolveFlow(flow: FlowTemplate, itemCount: number): FlowStep[] {
  return flow.steps.filter((step) => step.minItems <= itemCount);
}

export type RunContext = { mistakes: number };

export function conditionHolds(condition: RunCondition, context: RunContext): boolean {
  switch (condition) {
    case 'always':
      return true;
    case 'has_mistakes':
      return context.mistakes > 0;
    default: {
      const unknown: never = condition;
      throw new Error(`unknown step condition ${String(unknown)}`);
    }
  }
}

/** The index of the first step at or after `from` that should run now, or -1 if there is none. */
export function nextRunnableIndex(steps: readonly FlowStep[], from: number, context: RunContext): number {
  for (let index = from; index < steps.length; index += 1) {
    if (conditionHolds(steps[index].runIf, context)) return index;
  }
  return -1;
}
