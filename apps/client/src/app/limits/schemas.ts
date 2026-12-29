import { z } from 'zod';

/** Periods a limit can apply to. */
export const periods = ['Month', 'Quarter', 'Year'] as const;

/** Validation of the form for a new limit. */
export const createLimitSchema = z.object({
  active: z.boolean(),
  description: z.string().trim().max(250, 'Description must be at most 250 characters'),
  limit: z.number({ error: 'Enter a limit' }).positive('Limit must be greater than zero'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters'),
  period: z.enum(periods),
  resourceId: z.string().min(1, 'Select a resource'),
  /** All rooms of the resource; those without an amount have no limit of their own. */
  rooms: z.array(
    z.object({
      limit: z.number({ error: 'Enter a number' }).positive('Limit must be greater than zero').nullable(),
      room: z.string(),
    }),
  ),
});

/** Validation of the form for an existing limit. */
export const updateLimitSchema = z.object({
  active: z.boolean(),
  description: z.string().trim().max(250, 'Description must be at most 250 characters'),
  limit: z.number({ error: 'Enter a limit' }).positive('Limit must be greater than zero'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name must be at most 100 characters'),
  period: z.enum(periods),
  /** Only shown; the resource cannot be changed. */
  resourceId: z.string(),
  /** All rooms of the resource; those without an amount have no limit of their own. */
  rooms: z.array(
    z.object({
      limit: z.number({ error: 'Enter a number' }).positive('Limit must be greater than zero').nullable(),
      room: z.string(),
    }),
  ),
});

/** Values of the form for a new limit. */
export type CreateLimitValues = z.infer<typeof createLimitSchema>;
/** Values of the form for an existing limit. */
export type UpdateLimitValues = z.infer<typeof updateLimitSchema>;
/** Values the fields of both forms work with. */
export type LimitFormValues = CreateLimitValues | UpdateLimitValues;
