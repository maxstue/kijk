import { z } from 'zod';

/** Validation of the form for a new custom category. */
export const createCategorySchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a color'),
  kind: z.enum(['Expense', 'Income']),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Name must be at most 50 characters'),
});

/** Validation of the form for an existing custom category. */
export const updateCategorySchema = z.object({
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a color'),
  kind: z.enum(['Expense', 'Income']),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(50, 'Name must be at most 50 characters'),
});

/** Values of the form for a new custom category. */
export type CreateCategoryValues = z.infer<typeof createCategorySchema>;
/** Values of the form for an existing custom category. */
export type UpdateCategoryValues = z.infer<typeof updateCategorySchema>;
/** Values the fields of both forms work with. */
export type CategoryFormValues = CreateCategoryValues | UpdateCategoryValues;
