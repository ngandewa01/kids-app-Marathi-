import { z } from 'zod';

/**
 * Versioned content schema. Every language app ships a content file that must pass this check,
 * so a missing or misspelled field fails in tests, not on a child's phone.
 */

export const ItemSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    symbol: z.string().min(1).optional(),
    emoji: z.string().min(1).optional(),
    character: z.string().min(1).optional(),
  })
  .refine((item) => Boolean(item.symbol || item.emoji || item.character), {
    message: 'an item needs a symbol, an emoji, or a character to show',
  });

export const CategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  icon: z.string(),
  items: z.array(ItemSchema).min(3, 'a topic needs at least 3 items (a quiz offers 3 choices)'),
});

export const ContentSchema = z
  .object({
    schemaVersion: z.literal(1),
    language: z.string().regex(/^[a-z]{2,3}(-[A-Z]{2})?$/, 'language must be a tag such as mr-IN'),
    regions: z.array(z.string().regex(/^IN(-[A-Z]{2})?$/)).min(1),
    appName: z.string().min(1),
    ui: z.record(z.string(), z.string().min(1)),
    categories: z.array(CategorySchema).min(1),
  })
  .superRefine((content, ctx) => {
    const categoryIds = new Set<string>();
    const itemIds = new Set<string>();
    content.categories.forEach((category, ci) => {
      if (categoryIds.has(category.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['categories', ci, 'id'],
          message: `duplicate category id ${category.id}`,
        });
      }
      categoryIds.add(category.id);
      category.items.forEach((item, ii) => {
        if (itemIds.has(item.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['categories', ci, 'items', ii, 'id'],
            message: `duplicate item id ${item.id}`,
          });
        }
        itemIds.add(item.id);
      });
    });
  });

export type Item = z.infer<typeof ItemSchema>;
export type Category = z.infer<typeof CategorySchema>;
export type Content = z.infer<typeof ContentSchema>;

/** Checks unknown data against the schema. Throws a readable error if it is not valid. */
export function parseContent(data: unknown): Content {
  return ContentSchema.parse(data);
}
