import { describe, expect, test } from 'vite-plus/test';

import type { Consumption } from '@/shared/types/domain';

import { createAnnualColumns, findPreviousReading, getEntryDate } from './helpers';

const today = new Date(2026, 10, 12);

test.each([
  { year: 2026, month: 'november', expected: new Date(2026, 10, 12) },
  { year: 2026, month: 'october', expected: new Date(2026, 9, 31) },
  { year: 2024, month: 'february', expected: new Date(2024, 1, 29) },
  { year: 2025, month: 'december', expected: new Date(2025, 11, 31) },
  { year: 2026, month: 'december', expected: new Date(2026, 10, 12) },
] as const)(
  'entries of $month $year start with the end of the month, but not in the future',
  ({ year, month, expected }) => {
    expect(getEntryDate(year, month, today)).toEqual(expected);
  },
);

test('the previous reading comes from the same meter, up to the date and across years', () => {
  const entry = (meterId: string, date: string, calculatedMeterReading: number | null) =>
    ({ meter: { id: meterId }, date: `${date}T00:00:00Z`, calculatedMeterReading }) as unknown as Consumption;
  const entries = [
    entry('warm', '2026-02-28', 30),
    entry('cold', '2026-01-31', 99),
    entry('warm', '2026-01-15', null),
    entry('warm', '2025-12-31', 10),
  ];

  expect(findPreviousReading(entries, 'warm', new Date(2026, 0, 31))?.calculatedMeterReading).toBe(10);
  expect(findPreviousReading(entries, 'warm', new Date(2026, 1, 28))?.calculatedMeterReading).toBe(30);
  expect(findPreviousReading(entries, undefined, new Date(2026, 1, 28))).toBeUndefined();
});

describe('change of a year from the previous one', () => {
  const change = (year: Record<number, number>, previousYear: Record<number, number>) =>
    createAnnualColumns(entries(year), entries(previousYear))[0].change;

  test('ends with the last month both years have reached', () => {
    expect(change({ 1: 50, 2: 50 }, { 1: 100, 2: 100, 3: 500 })).toBe(-0.5);
    expect(change({ 1: 100, 2: 100 }, { 1: 100 })).toBe(0);
  });

  test('starts with the first consumption of the previous year, not with its first meter reading', () => {
    expect(change({ 5: 900, 6: 900, 7: 150 }, { 6: 0, 7: 100 })).toBe(0.5);
  });

  test('includes months without a reading, because the next one contains their consumption', () => {
    expect(change({ 1: 100, 3: 200 }, { 1: 100, 2: 100, 3: 100 })).toBe(0);
  });

  test('is missing without a common period', () => {
    expect(change({ 1: 100 }, {})).toBeUndefined();
    expect(change({ 1: 100 }, { 2: 100 })).toBeUndefined();
  });

  /** One entry per month number with its consumption. */
  function entries(consumptionByMonth: Record<number, number>) {
    return Object.entries(consumptionByMonth).map(
      ([month, calculatedConsumption]) =>
        ({
          calculatedConsumption,
          date: `2026-${month.padStart(2, '0')}-28T00:00:00Z`,
          meter: { id: 'meter' },
          resource: { id: 'electricity', name: 'Electricity' },
        }) as Consumption,
    );
  }
});
