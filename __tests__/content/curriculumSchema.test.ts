import { checkCurriculum, CurriculumError, parseCurriculum } from '../../src/content/curriculumChecks';
import {
  AssetSchema,
  FlowTemplateSchema,
  HexColourSchema,
  LessonSchema,
  StableIdSchema,
  StepKeySchema,
  VisualSchema,
  type Curriculum,
} from '../../src/content/curriculumSchema';
import { marathi } from '../../test-support/lessons';

const clone = (): Curriculum => structuredClone(marathi());
const flow = () => structuredClone(marathi().flows[0]);

describe('ids and keys', () => {
  it('accepts stable ids and step keys', () => {
    for (const id of ['swar.a', 'numbers.1', 'swar-01', 'img.fruits.apple', 'standard']) {
      expect(StableIdSchema.safeParse(id).success).toBe(true);
    }
    for (const key of ['welcome', 'guided_practice']) expect(StepKeySchema.safeParse(key).success).toBe(true);
  });

  it('rejects ids that are not stable, readable slugs', () => {
    for (const id of ['', 'Swar.A', 'swar a', '.a', 'a..b', 'अ', '1abc', 'a.']) {
      expect(StableIdSchema.safeParse(id).success).toBe(false);
    }
    expect(StepKeySchema.safeParse('guided-practice').success).toBe(false);
  });
});

describe('visuals and assets', () => {
  it('accepts a symbol, a swatch and an illustration', () => {
    expect(VisualSchema.safeParse({ kind: 'symbol', text: 'अ' }).success).toBe(true);
    expect(VisualSchema.safeParse({ kind: 'swatch', hex: '#D32F2F' }).success).toBe(true);
    expect(VisualSchema.safeParse({ kind: 'illustration', assetId: 'img.fruits.apple' }).success).toBe(true);
  });

  it('has no emoji visual', () => {
    expect(VisualSchema.safeParse({ kind: 'emoji', text: 'x' }).success).toBe(false);
  });

  it('rejects malformed colours and stray fields', () => {
    for (const hex of ['red', '#d32f2f', '#D32F2', 'D32F2F'])
      expect(HexColourSchema.safeParse(hex).success).toBe(false);
    expect(VisualSchema.safeParse({ kind: 'symbol', text: 'अ', extra: 1 }).success).toBe(false);
  });

  it('requires a file for approved artwork and forbids one for missing artwork', () => {
    expect(AssetSchema.safeParse({ id: 'img.a', kind: 'illustration', status: 'approved' }).success).toBe(
      false,
    );
    expect(
      AssetSchema.safeParse({ id: 'img.a', kind: 'illustration', status: 'approved', file: 'a.png' }).success,
    ).toBe(true);
    expect(
      AssetSchema.safeParse({ id: 'img.a', kind: 'illustration', status: 'missing', file: 'a.png' }).success,
    ).toBe(false);
    expect(AssetSchema.safeParse({ id: 'img.a', kind: 'illustration', status: 'missing' }).success).toBe(
      true,
    );
  });
});

describe('flow templates', () => {
  it('accepts the standard template and fills in defaults', () => {
    const parsed = FlowTemplateSchema.parse(flow());
    expect(parsed.steps[0]).toMatchObject({ minItems: 0, runIf: 'always' });
  });

  it('must start with welcome and end with one completion step', () => {
    const noWelcome = flow();
    noWelcome.steps.shift();
    expect(FlowTemplateSchema.safeParse(noWelcome).success).toBe(false);
    const noCompletion = flow();
    noCompletion.steps.pop();
    expect(FlowTemplateSchema.safeParse(noCompletion).success).toBe(false);
  });

  it('rejects repeated step keys', () => {
    const repeated = flow();
    repeated.steps[2].key = repeated.steps[1].key;
    expect(FlowTemplateSchema.safeParse(repeated).success).toBe(false);
  });

  it('cannot hide the first or last step', () => {
    const hidden = flow();
    hidden.steps[hidden.steps.length - 1] = { ...hidden.steps[hidden.steps.length - 1], minItems: 4 };
    expect(FlowTemplateSchema.safeParse(hidden).success).toBe(false);
  });

  it('rejects an unknown step type, an unknown activity and a condition the engine cannot evaluate', () => {
    const base = flow();
    const withStep = (step: unknown) =>
      FlowTemplateSchema.safeParse({
        ...base,
        steps: [base.steps[0], step, base.steps[base.steps.length - 1]],
      });
    expect(withStep({ key: 'x', type: 'game' }).success).toBe(false);
    // listen-and-pick needs audio, which this milestone does not have, so it is not an accepted activity
    expect(
      withStep({
        key: 'x',
        type: 'practice',
        activity: 'listen_pick',
        params: { direction: 'mixed', choices: 3 },
      }).success,
    ).toBe(false);
    expect(
      withStep({
        key: 'x',
        type: 'practice',
        activity: 'multiple_choice',
        params: { direction: 'mixed' },
        runIf: 'sometimes',
      }).success,
    ).toBe(false);
  });

  it('limits answers per question to 2 to 4', () => {
    const base = flow();
    const practice = (choices: number) =>
      FlowTemplateSchema.safeParse({
        ...base,
        steps: [
          base.steps[0],
          {
            key: 'p',
            type: 'practice',
            activity: 'multiple_choice',
            params: { direction: 'mixed', choices },
          },
          base.steps[base.steps.length - 1],
        ],
      }).success;
    expect([1, 2, 4, 5].map(practice)).toEqual([false, true, true, false]);
  });
});

describe('lessons', () => {
  const lesson = { id: 'l-01', categoryId: 'swar', title: 'x', flowId: 'standard' };

  it('holds 3 to 6 different items', () => {
    const make = (itemIds: string[]) => LessonSchema.safeParse({ ...lesson, itemIds }).success;
    expect(make(['a.1', 'a.2'])).toBe(false);
    expect(make(['a.1', 'a.2', 'a.3'])).toBe(true);
    expect(make(['a.1', 'a.2', 'a.3', 'a.4', 'a.5', 'a.6'])).toBe(true);
    expect(make(['a.1', 'a.2', 'a.3', 'a.4', 'a.5', 'a.6', 'a.7'])).toBe(false);
    expect(make(['a.1', 'a.2', 'a.2'])).toBe(false);
  });

  it('has no learning goal unless one was written', () => {
    expect(LessonSchema.parse({ ...lesson, itemIds: ['a.1', 'a.2', 'a.3'] }).goalText).toBeUndefined();
  });
});

describe('cross-checks on a whole curriculum', () => {
  it('finds nothing wrong with the real Marathi content', () => {
    expect(checkCurriculum(marathi())).toEqual([]);
  });

  const problemsAfter = (change: (c: Curriculum) => void) => {
    const c = clone();
    change(c);
    return checkCurriculum(c).join('\n');
  };

  it('finds ids that do not exist', () => {
    expect(problemsAfter((c) => (c.items[0].categoryId = 'nope'))).toMatch(/unknown category nope/);
    expect(problemsAfter((c) => (c.lessons[0].itemIds[0] = 'swar.nope'))).toMatch(/unknown item swar\.nope/);
    expect(problemsAfter((c) => (c.lessons[0].flowId = 'nope'))).toMatch(/unknown flow nope/);
  });

  it('finds a lesson that mixes categories', () => {
    expect(problemsAfter((c) => (c.lessons[0].itemIds[0] = 'numbers.1'))).toMatch(
      /uses numbers\.1 from numbers/,
    );
  });

  it('finds duplicate ids', () => {
    expect(problemsAfter((c) => (c.items[1].id = c.items[0].id))).toMatch(/duplicate item id/);
    expect(problemsAfter((c) => (c.lessons[1].id = c.lessons[0].id))).toMatch(/duplicate lesson id/);
  });

  it('finds items a child could not tell apart', () => {
    expect(problemsAfter((c) => (c.items[1].name = c.items[0].name))).toMatch(/both called/);
    expect(problemsAfter((c) => (c.items[1].visual = structuredClone(c.items[0].visual)))).toMatch(
      /share the symbol/,
    );
    const colour = (c: Curriculum) => c.items.filter((i) => i.visual.kind === 'swatch');
    expect(problemsAfter((c) => (colour(c)[1].visual = structuredClone(colour(c)[0].visual)))).toMatch(
      /share the colour/,
    );
  });

  it('finds items that are in no lesson, and artwork that no item uses', () => {
    expect(problemsAfter((c) => c.lessons.shift())).toMatch(/is not in any lesson/);
    expect(
      problemsAfter((c) => c.assets.push({ id: 'img.spare', kind: 'illustration', status: 'missing' })),
    ).toMatch(/img\.spare is not used/);
  });

  it('finds an item that points at missing artwork, or shares artwork with another item', () => {
    const fruit = (c: Curriculum) => c.items.filter((i) => i.visual.kind === 'illustration');
    expect(
      problemsAfter((c) => (fruit(c)[0].visual = { kind: 'illustration', assetId: 'img.nope' })),
    ).toMatch(/unknown asset/);
    expect(problemsAfter((c) => (fruit(c)[1].visual = structuredClone(fruit(c)[0].visual)))).toMatch(
      /is used by both/,
    );
  });

  it('finds a flow that cannot be played with a lesson of this size, or a category too small to answer from', () => {
    expect(
      problemsAfter((c) => {
        c.flows[0].steps.find((s) => s.key === 'guided_practice')!.minItems = 6;
        c.flows[0].steps.find((s) => s.key === 'independent_practice')!.minItems = 6;
      }),
    ).toMatch(/too few items for any practice step/);
    expect(
      problemsAfter((c) => {
        const step = c.flows[0].steps.find((s) => s.key === 'guided_practice');
        if (step?.type === 'practice') step.params.choices = 4;
        c.items = c.items.filter((i) => i.categoryId !== 'fruits' || i.id === 'fruits.apple');
        c.lessons = c.lessons.filter((l) => l.categoryId !== 'fruits');
        c.assets = c.assets.filter((a) => !a.id.startsWith('img.fruits.') || a.id === 'img.fruits.apple');
        c.lessons.push({
          id: 'fruits-01',
          categoryId: 'fruits',
          title: 'x',
          itemIds: ['fruits.apple', 'fruits.apple2', 'fruits.apple3'],
          flowId: 'standard',
        });
      }),
    ).toMatch(/needs 4 answers/);
  });

  it('reports every problem at once', () => {
    const c = clone();
    c.items[0].categoryId = 'nope';
    c.lessons[0].flowId = 'nope';
    expect(() => parseCurriculum(c)).toThrow(CurriculumError);
    try {
      parseCurriculum(c);
    } catch (error) {
      expect((error as CurriculumError).problems.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('rejects data that does not match the schema, naming where', () => {
    const c = clone() as unknown as { items: { visual: unknown }[] };
    c.items[0].visual = { kind: 'emoji', text: 'x' };
    expect(() => parseCurriculum(c)).toThrow(/items\.0\.visual/);
  });
});
