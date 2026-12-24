import { z } from 'zod';

/** Validation of the cost form; months are the ISO date of their first day. */
export const costSchema = z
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

/** Values of the cost form. */
export type CostFormValues = z.infer<typeof costSchema>;
