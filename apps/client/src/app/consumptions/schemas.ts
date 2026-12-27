import type { ConsumptionReference } from '@kijk/api/consumptions/types';
import { z } from 'zod';

import { findReference } from '@/app/consumptions/helpers';
import { ValueTypes } from '@/shared/types/domain';

/** Date of an entry; compared with the time of the validation, because the form can stay open overnight. */
export const entryDateSchema = z
  .date()
  .refine((date) => date <= new Date(), { message: 'Date cannot be in the future' });

/** Same limit as in the API; the tooltip of the overview chart shows the whole text. */
export const descriptionMaxLength = 100;

/** Optional description of an entry, e.g. what explains a jump. */
export const descriptionSchema = z
  .string()
  .trim()
  .max(descriptionMaxLength, `Use at most ${descriptionMaxLength} characters`)
  .optional();

const consumptionUpdateSchema = z.object({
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
  description: descriptionSchema,
});

/** Validation of the update form; a meter reading is compared with the previous one in `references`. */
export const createUpdateSchema = (references?: ConsumptionReference[]) =>
  consumptionUpdateSchema.superRefine(({ meterId, startsNewMeterSegment, value, valueType }, context) => {
    if (valueType !== ValueTypes.ABSOLUTE || startsNewMeterSegment) {
      return;
    }
    const previous = Number(findReference(references, meterId)?.previousReading?.value ?? 0);
    if (value < previous) {
      context.addIssue({
        code: 'custom',
        message: `Must be at least ${previous.toLocaleString()}, the last reading`,
        path: ['value'],
      });
    }
  });

/** Input values of the update-consumption form. */
export type ConsumptionUpdateFormSchema = z.input<typeof consumptionUpdateSchema>;
