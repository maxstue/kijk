import { z } from 'zod';

import { findPreviousReading } from '@/app/consumptions/helpers';
import { descriptionSchema, entryDateSchema } from '@/app/consumptions/schemas';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';

const readingSchema = z
  .number({ error: 'Enter a number' })
  .min(0, { message: 'Value must not be negative' })
  .optional();

const readingsRowSchema = z.object({
  resourceId: z.uuid(),
  meterId: z.uuid().optional(),
  // Meters without a value are skipped.
  value: readingSchema,
  valueType: z.enum(ValueTypes),
  replaced: z.boolean(),
  finalReading: readingSchema,
  initialReading: readingSchema,
  // Only present after it was added through the options of the meter.
  description: descriptionSchema,
});

type Reading = z.output<typeof readingsRowSchema>;

/** Validation of the readings form; readings are compared with the previous ones in `consumptions`. */
export const createReadingsSchema = (consumptions: Consumption[]) =>
  z
    .object({
      date: entryDateSchema,
      readings: z.array(readingsRowSchema),
    })
    .superRefine(({ date, readings }, context) => {
      for (const [index, reading] of readings.entries()) {
        const { description, meterId, replaced, value, valueType } = reading;
        const addIssue = (field: keyof Reading, message: string) =>
          context.addIssue({ code: 'custom', message, path: ['readings', index, field] });
        if (description && value === undefined && !replaced) {
          addIssue('value', 'Enter a value to save the description');
        }
        // An amount stands on its own; only meter readings are compared.
        if (valueType === ValueTypes.RELATIVE) {
          continue;
        }
        const previous = Number(findPreviousReading(consumptions, meterId, date)?.calculatedMeterReading ?? 0);
        if (replaced) {
          checkReplacement(reading, previous, addIssue);
        } else if (value !== undefined && value < previous) {
          addIssue('value', tooLowMessage(previous));
        }
      }
    });

const tooLowMessage = (previous: number) => `Must be at least ${previous.toLocaleString()}, the last reading`;

/** A replaced meter needs its last reading as well as the start and current reading of the new one. */
function checkReplacement(
  { finalReading, initialReading, value }: Reading,
  previous: number,
  addIssue: (field: keyof Reading, message: string) => void,
) {
  if (value === undefined) {
    addIssue('value', 'Enter the current reading of the new meter');
  } else if (initialReading !== undefined && value < initialReading) {
    addIssue('value', 'Must not be lower than the start of the new meter');
  }
  if (finalReading === undefined) {
    addIssue('finalReading', 'Enter the last reading of the old meter');
  } else if (finalReading < previous) {
    addIssue('finalReading', tooLowMessage(previous));
  }
  if (initialReading === undefined) {
    addIssue('initialReading', 'Enter the start of the new meter');
  }
}

/** Input values of the readings form. */
export type ReadingsFormSchema = z.input<ReturnType<typeof createReadingsSchema>>;
