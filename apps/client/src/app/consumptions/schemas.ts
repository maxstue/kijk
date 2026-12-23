import { z } from 'zod';

import { ValueTypes } from '@/shared/types/domain';

/** Date of an entry; compared with the time of the validation, because the form can stay open overnight. */
export const entryDateSchema = z
  .date()
  .refine((date) => date <= new Date(), { message: 'Date cannot be in the future' });

/** Validation of the update-consumption form. */
export const consumptionUpdateSchema = z.object({
  id: z.uuid(),
  value: z.number({ error: 'Enter a value' }).min(0, {
    message: 'Value must not be negative',
  }),
  valueType: z.enum(ValueTypes).default('Absolute'),
  startsNewMeterSegment: z.boolean().default(false),
  resourceId: z.uuid(),
  // Empty while a choice between several meters is open; omitted when the entry creates the meter of the resource.
  meterId: z.uuid({ error: 'Select a meter' }).optional(),
  spaceId: z.uuid().optional(),
  date: entryDateSchema,
});

/** Input values of the update-consumption form. */
export type ConsumptionUpdateFormSchema = z.input<typeof consumptionUpdateSchema>;
