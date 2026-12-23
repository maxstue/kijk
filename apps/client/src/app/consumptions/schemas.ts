import { z } from 'zod';

import { findPreviousReading } from '@/app/consumptions/helpers';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';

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
  // Date is not allowed to be in the future
  date: z.date().max(new Date(), {
    message: 'Date cannot be in the future',
  }),
});

/** Input values of the create-consumption form. */
export type ConsumptionCreateFormSchema = z.input<typeof consumptionCreateSchema>;

/** Validation of the update-consumption form. */
export const consumptionUpdateSchema = z.object({
  id: z.uuid(),
  value: z.number().min(0, {
    message: 'Value must not be negative',
  }),
  valueType: z.enum(ValueTypes).default('Absolute'),
  startsNewMeterSegment: z.boolean().default(false),
  resourceId: z.uuid(),
  // Empty while a choice between several meters is open; omitted when the first entry creates the meter.
  meterId: z.uuid({ error: 'Select a meter' }).optional(),
  spaceId: z.uuid().optional(),
  // Date is not allowed to be in the future
  date: z.date().max(new Date(), {
    message: 'Date cannot be in the future',
  }),
});

/** Input values of the update-consumption form. */
export type ConsumptionUpdateFormSchema = z.input<typeof consumptionUpdateSchema>;

const readingSchema = z.number().min(0, { message: 'Value must not be negative' }).optional();

/** Validation of the readings form; readings are compared with the previous ones in `consumptions`. */
export const createReadingsSchema = (consumptions: Consumption[]) =>
  z
    .object({
      date: z.date().refine((date) => date <= new Date(), { message: 'Date cannot be in the future' }),
      readings: z.array(
        z.object({
          resourceId: z.uuid(),
          meterId: z.uuid().optional(),
          // Meters without a value are skipped.
          value: readingSchema,
          replaced: z.boolean(),
          finalReading: readingSchema,
          initialReading: readingSchema,
        }),
      ),
    })
    .superRefine(({ date, readings }, context) => {
      for (const [index, reading] of readings.entries()) {
        const { finalReading, initialReading, meterId, replaced, value } = reading;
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
