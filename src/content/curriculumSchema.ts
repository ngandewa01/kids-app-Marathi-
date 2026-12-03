import { z } from 'zod';

/**
 * The curriculum model: categories, learning items, lessons and the lesson-flow templates.
 * The same schemas check the authored source files (content-src/), the built content database
 * when the app loads it, and feed the lesson engine's types. Everything is referred to by a
 * stable id or a step key. Order is the order of the arrays: there are no position numbers to author.
 *
 * Nothing here may use features that older phone JavaScript engines lack (no Unicode property
 * escapes): this code runs on the phone.
 */

/** Ids never change once used and are never reused: `swar.a`, `fruits.mango`, `numbers.1`, `swar-01`. */
export const StableIdSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9_-]*(\.[a-z0-9_-]+)*$/,
    'an id is lower-case letters, digits, "_", "-" and "." segments',
  );

/** A step key names a step of a lesson flow: `guided_practice`. Progress refers to steps by key. */
export const StepKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, 'a step key is lower-case letters, digits and "_"');

export const HexColourSchema = z.string().regex(/^#[0-9A-F]{6}$/, 'a colour is #RRGGBB in capitals');

/**
 * What a child looks at for an item.
 *  - symbol:       a letter or a numeral, shown on a designed tile
 *  - swatch:       a solid colour (a colour is shown, never described by a picture of something)
 *  - illustration: approved artwork. Until the artwork is approved, lessons that need it are unavailable.
 */
export const VisualSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('symbol'), text: z.string().min(1) }),
  z.strictObject({ kind: z.literal('swatch'), hex: HexColourSchema }),
  z.strictObject({ kind: z.literal('illustration'), assetId: StableIdSchema }),
]);

export const CategorySchema = z.strictObject({
  id: StableIdSchema,
  title: z.string().min(1),
});

/** For a letter, `name` is its example word (कमळ for क). For everything else it is the item's name. */
export const LearningItemSchema = z.strictObject({
  id: StableIdSchema,
  categoryId: StableIdSchema,
  name: z.string().min(1),
  visual: VisualSchema,
});

/** A piece of artwork. `approved` needs a file; `missing` is a request for art that does not exist yet. */
export const AssetSchema = z
  .strictObject({
    id: StableIdSchema,
    kind: z.literal('illustration'),
    status: z.enum(['missing', 'approved']),
    file: z.string().min(1).optional(),
    credit: z.string().min(1).optional(),
  })
  .superRefine((asset, ctx) => {
    if (asset.status === 'approved' && !asset.file) {
      ctx.addIssue({ code: 'custom', path: ['file'], message: 'an approved asset needs a file' });
    }
    if (asset.status === 'missing' && asset.file) {
      ctx.addIssue({ code: 'custom', path: ['file'], message: 'a missing asset cannot have a file' });
    }
  });

/** The conditions a step can have. A closed list: the engine knows how to evaluate each. */
export const RUN_CONDITIONS = ['always', 'has_mistakes'] as const;
export const RunConditionSchema = z.enum(RUN_CONDITIONS);

const common = {
  key: StepKeySchema,
  /** The step is left out of a lesson with fewer items than this. Decided when the lesson starts. */
  minItems: z.number().int().min(0).default(0),
  /** The step runs only when this holds. Decided while the lesson runs. */
  runIf: RunConditionSchema.default('always'),
};

/**
 * multiple_choice: one question per item, with `choices` answers. A wrong tap removes that answer
 * and the child keeps trying. `direction` says what is shown and what is picked.
 */
export const MultipleChoiceParamsSchema = z.strictObject({
  direction: z.enum(['visual_to_name', 'name_to_visual', 'mixed']),
  choices: z.number().int().min(2).max(4).default(3),
});

export const FlowStepSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...common, type: z.literal('welcome') }),
  z.strictObject({
    ...common,
    type: z.literal('present'),
    activity: z.literal('flashcard'),
    params: z.strictObject({ show: z.enum(['visual', 'visual_name']) }),
  }),
  z.strictObject({ ...common, type: z.literal('explore'), activity: z.literal('explore') }),
  z.strictObject({
    ...common,
    type: z.literal('practice'),
    activity: z.literal('multiple_choice'),
    params: MultipleChoiceParamsSchema,
  }),
  z.strictObject({
    ...common,
    type: z.literal('review'),
    activity: z.literal('multiple_choice'),
    params: MultipleChoiceParamsSchema,
  }),
  z.strictObject({ ...common, type: z.literal('completion') }),
]);

export const FlowTemplateSchema = z
  .strictObject({
    id: StableIdSchema,
    title: z.string().min(1),
    steps: z.array(FlowStepSchema).min(2),
  })
  .superRefine((flow, ctx) => {
    const keys = new Set<string>();
    flow.steps.forEach((step, index) => {
      if (keys.has(step.key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index, 'key'],
          message: `duplicate step key ${step.key}`,
        });
      }
      keys.add(step.key);
    });
    if (flow.steps[0]?.type !== 'welcome') {
      ctx.addIssue({ code: 'custom', path: ['steps', 0], message: 'a flow starts with a welcome step' });
    }
    if (flow.steps[flow.steps.length - 1]?.type !== 'completion') {
      ctx.addIssue({ code: 'custom', path: ['steps'], message: 'a flow ends with a completion step' });
    }
    if (flow.steps.filter((step) => step.type === 'completion').length !== 1) {
      ctx.addIssue({ code: 'custom', path: ['steps'], message: 'a flow has exactly one completion step' });
    }
    // The first and last steps must always be part of every lesson, so a lesson can always start and finish.
    flow.steps.forEach((step, index) => {
      if (
        (step.type === 'welcome' || step.type === 'completion') &&
        (step.minItems !== 0 || step.runIf !== 'always')
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['steps', index],
          message: `${step.type} cannot have minItems or a runIf condition`,
        });
      }
    });
  });

export const MIN_LESSON_ITEMS = 3;
export const MAX_LESSON_ITEMS = 6;

/** How items are grouped into lessons is content, not code: it can change without touching the app. */
export const LessonSchema = z
  .strictObject({
    id: StableIdSchema,
    categoryId: StableIdSchema,
    title: z.string().min(1),
    /** Optional learning goal for the welcome step. Left out until an educator writes it. */
    goalText: z.string().min(1).optional(),
    itemIds: z.array(StableIdSchema).min(MIN_LESSON_ITEMS).max(MAX_LESSON_ITEMS),
    flowId: StableIdSchema,
  })
  .superRefine((lesson, ctx) => {
    if (new Set(lesson.itemIds).size !== lesson.itemIds.length) {
      ctx.addIssue({ code: 'custom', path: ['itemIds'], message: 'an item appears twice in a lesson' });
    }
  });

/** Where each kind of reviewable content stands. Nothing is "reviewed" until a person says so. */
export const ReviewStatusSchema = z.enum(['unreviewed', 'proposed', 'reviewed']);

export const PackInfoSchema = z.strictObject({
  language: z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/, 'a language tag such as mr-IN'),
  review: z.strictObject({
    /** The romanised ids (swar.a, vyanjan.ka ...) are the author's, not a native speaker's. */
    romanisedIds: ReviewStatusSchema,
    lessonTitles: ReviewStatusSchema,
    swatchColours: ReviewStatusSchema,
  }),
});

export const CurriculumSchema = z.strictObject({
  pack: PackInfoSchema,
  categories: z.array(CategorySchema).min(1),
  items: z.array(LearningItemSchema).min(1),
  lessons: z.array(LessonSchema).min(1),
  flows: z.array(FlowTemplateSchema).min(1),
  assets: z.array(AssetSchema),
});

export type Visual = z.infer<typeof VisualSchema>;
export type CurriculumCategory = z.infer<typeof CategorySchema>;
export type LearningItem = z.infer<typeof LearningItemSchema>;
export type CurriculumAsset = z.infer<typeof AssetSchema>;
export type FlowStep = z.infer<typeof FlowStepSchema>;
export type FlowTemplate = z.infer<typeof FlowTemplateSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type PackInfo = z.infer<typeof PackInfoSchema>;
export type Curriculum = z.infer<typeof CurriculumSchema>;
export type MultipleChoiceParams = z.infer<typeof MultipleChoiceParamsSchema>;
export type RunCondition = z.infer<typeof RunConditionSchema>;
