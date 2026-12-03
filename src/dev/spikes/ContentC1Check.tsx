import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { createContentStore } from '../../data/content/contentStore';
import { findContentPack } from '../../data/content/packs';
import { openContentDatabase, openInstalledContent } from '../../data/content/openContentDatabase';
import { createLessonEngine, type LessonRun } from '../../domain/lessonRun';
import { colors, space } from '../../ui/theme';
import { userSnapshot } from './contentDb/userSnapshot';
import { Section, spikeStyles } from './Section';

/** Marker for check:bundle: this developer screen must not be in a normal build. */
export const CONTENT_C1_DEVICE_CHECK = 'CONTENT_C1_DEVICE_CHECK';

type Line = { ok: boolean | null; text: string };

/** The real access layer, opening the real production content database. Not wired into app start-up. */
const newStore = () =>
  createContentStore(async (language) => {
    const pack = findContentPack(language);
    return pack ? openContentDatabase(pack) : null;
  });

/** Plays a lesson like a child would: finish every step, optionally with one wrong tap per question. */
function play(engineRun: { engine: ReturnType<typeof createLessonEngine> }, wrongTaps: number) {
  const { engine } = engineRun;
  let run: LessonRun = engine.start();
  const keys = [run.stepKey];
  for (let guard = 0; run.status === 'running' && guard < 40; guard += 1) {
    const activity = run.activity;
    if (activity?.kind === 'flashcard') {
      for (let i = 0; i < activity.itemIds.length; i += 1) run = engine.dispatch(run, { type: 'next' });
    } else if (activity?.kind === 'explore') {
      for (const itemId of activity.itemIds) run = engine.dispatch(run, { type: 'tap', itemId });
    } else if (activity?.kind === 'multiple_choice') {
      for (let q = 0; q < activity.questions.length; q += 1) {
        const state = run.activity;
        if (state?.kind !== 'multiple_choice') break;
        const question = state.questions[state.index];
        for (const optionId of question.optionIds
          .filter((id) => id !== question.targetId)
          .slice(0, wrongTaps)) {
          run = engine.dispatch(run, { type: 'answer', optionId });
        }
        run = engine.dispatch(run, { type: 'answer', optionId: question.targetId });
        run = engine.dispatch(run, { type: 'next' });
      }
    }
    run = engine.dispatch(run, { type: 'continue' });
    keys.push(run.stepKey);
  }
  return { run, keys };
}

async function loadAndCheck(say: (ok: boolean | null, text: string) => void) {
  const store = newStore();
  const started = Date.now();
  await store.getState().init('mr-IN');
  const loadMs = Date.now() - started;
  const state = store.getState();
  if (state.status !== 'ready' || !state.curriculum) {
    say(false, `load failed: ${state.status} ${state.error ?? ''}`);
    return;
  }
  const c = state.curriculum;
  say(true, `loaded: install ${state.install?.status} · content ${state.contentVersion?.slice(0, 12)}`);
  say(
    c.categories.length === 9 && c.items.length === 111 && c.lessons.length === 25,
    `${c.categories.length} categories, ${c.items.length} items, ${c.lessons.length} lessons (expect 9, 111, 25)`,
  );
  const open = [...state.availability.values()].filter((a) => a.available).length;
  say(
    open === 14,
    `lessons available: ${open} of ${c.lessons.length} (expect 14; the 11 object lessons wait for artwork)`,
  );
  say(
    c.pack.review.romanisedIds === 'unreviewed' && c.pack.review.lessonTitles === 'unreviewed',
    `review status: ids ${c.pack.review.romanisedIds}, titles ${c.pack.review.lessonTitles}, colours ${c.pack.review.swatchColours}`,
  );
  say(
    null,
    `colours: ${c.items.flatMap((i) => (i.visual.kind === 'swatch' ? [`${i.name} ${i.visual.hex}`] : [])).join(', ')}`,
  );

  // Restart: a second load must find the installed copy current and not copy anything.
  const again = newStore();
  const againStarted = Date.now();
  await again.getState().init('mr-IN');
  say(null, `load time: first ${loadMs} ms (install + read + check), second ${Date.now() - againStarted} ms`);
  say(
    again.getState().install?.status === 'current',
    `second start: install ${again.getState().install?.status} (expect current)`,
  );

  // A language without content is "unavailable", not an error.
  const english = newStore();
  await english.getState().init('en-IN');
  say(
    english.getState().status === 'unavailable',
    `English: ${english.getState().status} (expect unavailable)`,
  );

  // The lesson engine on this phone's JavaScript engine.
  const byId = new Map(c.items.map((i) => [i.id, i]));
  const engineFor = (lessonId: string) => {
    const lesson = c.lessons.find((l) => l.id === lessonId)!;
    return {
      engine: createLessonEngine({
        lessonId,
        items: lesson.itemIds.map((id) => byId.get(id)!),
        pool: c.items.filter((i) => i.categoryId === lesson.categoryId),
        flow: c.flows.find((f) => f.id === lesson.flowId)!,
      }),
    };
  };
  const five = play(engineFor('swar-01'), 0);
  say(
    five.keys.join('>') ===
      'welcome>introduction>look_listen>explore>guided_practice>independent_practice>completion' &&
      five.run.stars === 3,
    `5-item lesson, no mistakes: ${five.keys.join(' > ')} · stars ${five.run.stars}`,
  );
  const withMistakes = play(engineFor('swar-01'), 1);
  say(
    withMistakes.keys.includes('review') && withMistakes.run.status === 'completed',
    `5-item lesson, a wrong tap each: review ${withMistakes.keys.includes('review') ? 'ran' : 'did not run'} · stars ${withMistakes.run.stars}`,
  );
  const three = play(engineFor('fruits-02'), 0);
  say(
    three.keys.join('>') === 'welcome>introduction>look_listen>guided_practice>completion',
    `3-item lesson: ${three.keys.join(' > ')}`,
  );

  // The read-only guard on the real production file.
  const pack = findContentPack('mr-IN')!;
  const db = await openInstalledContent(pack.fileName);
  try {
    let refused = false;
    try {
      await db.all("INSERT INTO categories (id, position, title) VALUES ('x', 999, 'x')");
    } catch {
      refused = true;
    }
    say(refused, `write to the production content database refused: ${refused}`);
  } finally {
    await db.close();
  }
}

export function ContentC1Check() {
  const [lines, setLines] = useState<Line[]>([]);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    const out: Line[] = [];
    const before = await userSnapshot();
    try {
      await loadAndCheck((ok, text) => out.push({ ok, text }));
    } catch (error) {
      out.push({ ok: false, text: `crashed: ${error instanceof Error ? error.message : String(error)}` });
    }
    const after = await userSnapshot();
    out.push({
      ok: before === after,
      text: `user.db unchanged: ${before === after} (${before.split(' ').slice(0, 2).join(' ')})`,
    });
    setLines(out);
    setBusy(false);
  };

  return (
    <Section
      title="Content database, production layer (Milestone 3 · C1)"
      note="Installs and reads the real content.mr-IN.db with the real access layer, checks it, and plays lessons through the engine. Not connected to app start-up. Press it twice: the second run's 'second start' and install lines should both say current."
    >
      <View style={styles.buttons}>
        <TouchableOpacity style={spikeStyles.button} disabled={busy} onPress={() => void run()}>
          <Text style={spikeStyles.buttonText}>Run C1 checks</Text>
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
