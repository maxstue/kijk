import { z } from 'zod';

/** Validation of the budget form. */
export const createBudgetSchema = z.object({
  active: z.boolean(),
  amount: z.number({ error: 'Enter an amount' }).positive('Amount must be greater than zero'),
  categoryId: z.string().min(1, 'Select a category'),
  visibility: z.enum(['Shared', 'Private']),
});

/** Values of the budget form. */
export type CreateBudgetValues = z.infer<typeof createBudgetSchema>;

export const changeBudgetSchema = z.object({
  active: z.boolean(),
  amount: z.number({ error: 'Enter an amount' }).positive('Amount must be greater than zero'),
  categoryId: z.string().min(1, 'Select a category'),
  visibility: z.enum(['Shared', 'Private']),
});

export type ChangeBudgetValues = z.infer<typeof changeBudgetSchema>;
export type BudgetFieldsValues = CreateBudgetValues;
