import { z } from 'zod';

import { ValueTypes } from '@/shared/types/domain';

/** Date of an entry; compared with the time of the validation, because the form can stay open overnight. */
export const entryDateSchema = z
  .date()
  .refine((date) => date <= new Date(), { message: 'Date cannot be in the future' });

/** Validation of the create-consumption form. */
export const consumptionCreateSchema = z.object({
  value: z.number().min(0, {
    message: 'Value must not be negative',
  }),
  valueType: z.enum(ValueTypes).default('Absolute'),
  startsNewMeterSegment: z.boolean().default(false),
  resourceId: z.uuid(),
  // Empty while a choice between several meters is open; omitted when the first entry creates the meter.
  meterId: z.uuid({ error: 'Select a meter' }).optional(),
  spaceId: z.uuid().optional(),
  date: entryDateSchema,
});

/** Input values of the create-consumption form. */
export type ConsumptionCreateFormSchema = z.input<typeof consumptionCreateSchema>;

/** Validation of the update-consumption form. */
export const consumptionUpdateSchema = consumptionCreateSchema.extend({ id: z.uuid() });

/** Input values of the update-consumption form. */
export type ConsumptionUpdateFormSchema = z.input<typeof consumptionUpdateSchema>;
