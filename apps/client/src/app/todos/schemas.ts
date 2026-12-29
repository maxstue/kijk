import { z } from 'zod';

/** Units in which a repetition is counted. */
export const repeatUnits = ['Day', 'Week', 'Month', 'Year'] as const;

const repeatSchema = z.object({
  interval: z
    .number({ error: 'Enter a number' })
    .int('Enter a whole number')
    .min(1, 'Must be at least 1')
    .max(99, 'Must be at most 99'),
  unit: z.enum(repeatUnits),
});

/** Validation of the todo form. */
export const todoSchema = z.object({
  /** In the order of their turns. */
  assigneeIds: z.array(z.string()),
  dueOn: z.date({ error: 'Pick a date' }),
  name: z.string().trim().min(1, 'Enter a name').max(100, 'Name must be at most 100 characters'),
  repeat: repeatSchema.nullable(),
});

/** Values of the todo form. */
export type TodoFormValues = z.infer<typeof todoSchema>;
