import { z } from 'zod';

/** Periods a limit can apply to. */
export const periods = ['Month', 'Quarter', 'Year'] as const;

/** Validation of the limit form. */
export const limitSchema = z.object({
  active: z.boolean(),
  description: z.string().trim().max(250, 'Description must be at most 250 characters'),
  limit: z.number({ error: 'Enter a limit' }).positive('Limit must be greater than zero'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters'),
  period: z.enum(periods),
  /** Empty for all rooms. */
  room: z.string(),
  resourceId: z.string().min(1, 'Select a resource'),
});

/** Values of the limit form. */
export type LimitFormValues = z.infer<typeof limitSchema>;
