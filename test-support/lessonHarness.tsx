import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import type { Database } from '../src/data/db';

/**
 * Plays a lesson through the real lesson screen the way a child would, and records everything a child or the database can
 * observe, so runs can be compared. Used by the A3 audio tests (the parity tests prove that audio changes none of it).
 * The speaker button is the ONLY control left out of the comparison, because it is the thing that audio adds.
 */
export const NEXT = 'पुढे';
export const START = 'सुरू करा';
export const HEAR = 'पुन्हा ऐका';
export const AGAIN = 'पुन्हा खेळा';
const SAVING = 'जतन करत आहे…';

export const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
export const speakerButton = () => screen.queryByRole('button', { name: HEAR });

export type Observation = {
  /** The step, cards, cells, question and options on screen (by their test ids, in order). */
  ids: string[];
  /** Every control except the speaker, with whether it is enabled and selected. */
  controls: string[];
  /** Every piece of text except the speaker's label. */
  texts: string[];
  /** What a screen reader says about the stars, if stars are shown. */
  stars: string | null;
};

export function observe(): Observation {
  const ids = screen
    .queryAllByTestId(/^(card|explore|question|option|completion)/)
    .map((e) => String(e.props.testID));
  const controls = screen
    .queryAllByRole('button')
    .filter((b) => b.props.accessibilityLabel !== HEAR)
    .map(
      (b) =>
        `${b.props.accessibilityLabel ?? ''}|${b.props.accessibilityState?.disabled ? 'disabled' : 'enabled'}|${b.props.accessibilityState?.selected ? 'selected' : ''}`,
    );
  const texts = screen
    .queryAllByText(/.+/)
    .map((t) => (Array.isArray(t.props.children) ? t.props.children.join('') : String(t.props.children)))
    .filter((t) => t !== HEAR);
  const stars = screen.queryByLabelText(/of 3 stars/)?.props.accessibilityLabel ?? null;
  return { ids, controls, texts, stars };
}

export type DbRows = {
  progress: Record<string, unknown>[];
  results: Record<string, unknown>[];
};

/** The saved lesson state, without timestamps (they differ between runs; nothing else may). */
export async function dbRows(db: Database): Promise<DbRows> {
  const progress = await db.all(
    `SELECT lesson_id, status, current_step_key, best_stars, attempts, content_hash, completed_at IS NOT NULL AS completed
       FROM lesson_progress ORDER BY lesson_id`,
  );
  const results = await db.all(
    `SELECT lesson_id, step_key, correct_first_try, total, missed_item_ids FROM lesson_step_results ORDER BY lesson_id, step_key`,
  );
  return { progress, results };
}

export type TraceEntry = { action: string; seen: Observation; db: DbRows; saves: number };
export type Trace = TraceEntry[];

const settle = async () => {
  await waitFor(() => expect(screen.queryByText(SAVING)).toBeNull());
  await act(async () => {}); // let any audio promises run
};

export type PlayOptions = {
  db: Database;
  /** The number of saves so far (the screen's actions are wrapped to count them). */
  saves: () => number;
  /** Wrong taps before the right one, per question. */
  wrongTaps?: number;
  /** Press the speaker button on every step that has one. */
  pressSpeaker?: boolean;
  /** Press it many times and tap answers in a burst. */
  storm?: boolean;
  /** Stop before this many actions (to leave a lesson half way). */
  stopAfterActions?: number;
};

/** Plays until the lesson is complete (or `stopAfterActions`). Returns what was observed after every action. */
export async function playThrough(opts: PlayOptions): Promise<Trace> {
  const trace: Trace = [];
  let actions = 0;
  const record = async (action: string) => {
    await settle();
    trace.push({ action, seen: observe(), db: await dbRows(opts.db), saves: opts.saves() });
    actions += 1;
  };
  const tapSpeaker = async () => {
    const speaker = speakerButton();
    if (!speaker) return;
    const times = opts.storm ? 6 : 1;
    for (let i = 0; i < times; i += 1) await fireEvent.press(speaker);
    await act(async () => {});
  };

  await record('opened');
  for (let guard = 0; guard < 120; guard += 1) {
    if (opts.stopAfterActions !== undefined && actions >= opts.stopAfterActions) return trace;
    if (screen.queryByTestId('completion-stars')) return trace;
    const failedSave = screen.queryByTestId('save-failed');
    if (failedSave) {
      await fireEvent.press(within(failedSave).getByRole('button'));
      await record('retry the save');
      continue;
    }
    if (opts.pressSpeaker || opts.storm) await tapSpeaker();
    if (screen.queryByRole('button', { name: START })) {
      await press(START);
      await record('start');
    } else if (screen.queryByTestId(/^card-/)) {
      await press(NEXT);
      await record('next card');
    } else if (screen.queryAllByTestId(/^explore-/).length > 0) {
      for (const cell of screen.getAllByTestId(/^explore-/)) {
        await fireEvent.press(cell);
        await record(`tap ${String(cell.props.testID)}`);
      }
      await press(NEXT);
      await record('explore done');
    } else if (screen.queryByTestId(/^question-/)) {
      const target = String(screen.getByTestId(/^question-/).props.testID).replace('question-', '');
      const wrong = screen
        .getAllByTestId(/^option-/)
        .map((o) => String(o.props.testID).replace('option-', ''))
        .filter((id) => id !== target)
        .slice(0, opts.wrongTaps ?? 0);
      for (const id of wrong) {
        await fireEvent.press(screen.getByTestId(`option-${id}`));
        if (opts.storm) await fireEvent.press(screen.getByTestId(`option-${id}`)); // a second tap on a faded option does nothing
        await record(`wrong ${id}`);
      }
      await fireEvent.press(screen.getByTestId(`option-${target}`));
      await record(`right ${target}`);
      await press(NEXT);
      await record('next question');
    } else {
      await act(async () => {});
      await settle();
    }
  }
  throw new Error('the lesson did not finish');
}
