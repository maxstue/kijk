import { z } from 'zod';

/** The longest name of a todo. */
export const nameMaxLength = 100;
/** The largest number of units between two dates. */
export const maxInterval = 99;

/** Units in which a repetition is counted. */
export const repeatUnits = ['Day', 'Week', 'Month', 'Year'] as const;

const repeatSchema = z.object({
  interval: z
    .number({ error: 'Enter a number' })
    .int('Enter a whole number')
    .min(1, 'Must be at least 1')
    .max(maxInterval, `Must be at most ${maxInterval}`),
  unit: z.enum(repeatUnits),
});

/** Validation of the form for a new todo. */
export const createTodoSchema = z.object({
  /** In the order of their turns. */
  assigneeIds: z.array(z.string()),
  dueOn: z.date({ error: 'Pick a date' }),
  name: z.string().trim().min(1, 'Enter a name').max(nameMaxLength, `Name must be at most ${nameMaxLength} characters`),
  repeat: repeatSchema.nullable(),
});

/** Validation of the form for an existing todo. */
export const updateTodoSchema = z.object({
  /** In the order of their turns. */
  assigneeIds: z.array(z.string()),
  dueOn: z.date({ error: 'Pick a date' }),
  name: z.string().trim().min(1, 'Enter a name').max(nameMaxLength, `Name must be at most ${nameMaxLength} characters`),
  repeat: repeatSchema.nullable(),
});

/** Values of the form for a new todo. */
export type CreateTodoValues = z.infer<typeof createTodoSchema>;
/** Values of the form for an existing todo. */
export type UpdateTodoValues = z.infer<typeof updateTodoSchema>;
/** Values the fields of both forms work with. */
export type TodoFormValues = CreateTodoValues | UpdateTodoValues;
