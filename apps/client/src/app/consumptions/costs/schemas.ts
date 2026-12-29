import { z } from 'zod';

/** Validation of the form for a new cost. */
export const createCostSchema = z
  .object({
    amount: z
      .number({ error: 'Enter an amount' })
      .positive('Amount must be greater than zero')
      .multipleOf(0.01, 'Use at most two decimal places'),
    firstMonth: z.iso.date(),
    lastMonth: z.iso.date(),
    note: z.string().max(250, 'Use at most 250 characters'),
    resourceId: z.string().min(1, 'Select a resource'),
  })
  .refine((values) => values.firstMonth <= values.lastMonth, {
    message: 'Must not be before the first month',
    path: ['lastMonth'],
  });

/** Validation of the form for an existing cost. */
export const updateCostSchema = z
  .object({
    amount: z
      .number({ error: 'Enter an amount' })
      .positive('Amount must be greater than zero')
      .multipleOf(0.01, 'Use at most two decimal places'),
    firstMonth: z.iso.date(),
    lastMonth: z.iso.date(),
    note: z.string().max(250, 'Use at most 250 characters'),
    /** Only shown; the resource cannot be changed. */
    resourceId: z.string(),
  })
  .refine((values) => values.firstMonth <= values.lastMonth, {
    message: 'Must not be before the first month',
    path: ['lastMonth'],
  });

/** Values of the form for a new cost. */
export type CreateCostValues = z.infer<typeof createCostSchema>;
/** Values of the form for an existing cost. */
export type UpdateCostValues = z.infer<typeof updateCostSchema>;
/** Values the fields of both forms work with. */
export type CostFormValues = CreateCostValues | UpdateCostValues;
