import { z } from 'zod';

import { findPreviousReading } from '@/app/consumptions/helpers';
import { entryDateSchema } from '@/app/consumptions/schemas';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';

const readingSchema = z.number().min(0, { message: 'Value must not be negative' }).optional();

/** Validation of the readings form; readings are compared with the previous ones in `consumptions`. */
export const createReadingsSchema = (consumptions: Consumption[]) =>
  z
    .object({
      date: entryDateSchema,
      readings: z.array(
        z.object({
          resourceId: z.uuid(),
          meterId: z.uuid().optional(),
          // Meters without a value are skipped.
          value: readingSchema,
          valueType: z.enum(ValueTypes),
          replaced: z.boolean(),
          finalReading: readingSchema,
          initialReading: readingSchema,
        }),
      ),
    })
    .superRefine(({ date, readings }, context) => {
      for (const [index, reading] of readings.entries()) {
        const { finalReading, initialReading, meterId, replaced, value, valueType } = reading;
        // An amount stands on its own; only meter readings are compared.
        if (valueType === ValueTypes.RELATIVE) {
          continue;
        }
        const addIssue = (field: keyof typeof reading, message: string) =>
          context.addIssue({ code: 'custom', message, path: ['readings', index, field] });
        const previous = Number(findPreviousReading(consumptions, meterId, date)?.calculatedMeterReading ?? 0);
        const tooLow = `Must be at least ${previous.toLocaleString()}, the last reading`;

        if (!replaced) {
          if (value !== undefined && value < previous) {
            addIssue('value', tooLow);
          }
          continue;
        }

        if (value === undefined) {
          addIssue('value', 'Enter the current reading of the new meter');
        } else if (initialReading !== undefined && value < initialReading) {
          addIssue('value', 'Must not be lower than the start of the new meter');
        }
        if (finalReading === undefined) {
          addIssue('finalReading', 'Enter the last reading of the old meter');
        } else if (finalReading < previous) {
          addIssue('finalReading', tooLow);
        }
        if (initialReading === undefined) {
          addIssue('initialReading', 'Enter the start of the new meter');
        }
      }
    });

/** Input values of the readings form. */
export type ReadingsFormSchema = z.input<ReturnType<typeof createReadingsSchema>>;
