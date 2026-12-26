import { expect, test } from 'vite-plus/test';

import type { Consumption } from '@/shared/types/domain';

import { findExceededMaximum, findPreviousReading, getEntryDate, isFutureMonth } from './helpers';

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

test('a month is in the future until its first day', () => {
  expect(isFutureMonth(2026, 'november', today)).toBe(false);
  expect(isFutureMonth(2026, 'december', today)).toBe(true);
  expect(isFutureMonth(2025, 'december', today)).toBe(false);
  expect(isFutureMonth(2026, 'december', new Date(2026, 11, 1))).toBe(false);
});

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

const monthly = (amounts: number[]) =>
  amounts
    .map(
      (calculatedConsumption, index) =>
        ({
          id: `entry-${index}`,
          meter: { id: 'power' },
          date: `2026-0${index + 1}-01T00:00:00Z`,
          calculatedConsumption,
        }) as Consumption,
    )
    .toReversed();
// The first entry is the starting point; the highest day is in March (280 in 28 days).
const history = monthly([0, 155, 280, 217, 210]);
const entered = { meterId: 'power', date: new Date(2026, 5, 1) };

test.each([
  { name: 'up to twice the highest consumption', amount: 620, expected: undefined },
  { name: 'far above it', amount: 621, expected: { days: 31, maximum: 310 } },
  { name: 'after skipped months', amount: 1200, date: new Date(2026, 7, 1), expected: undefined },
  { name: 'a few days after the last entry', amount: 140, date: new Date(2026, 4, 2), expected: undefined },
  { name: 'before the first entry', amount: 9999, date: new Date(2025, 11, 1), expected: undefined },
  { name: 'another meter', amount: 9999, meterId: 'water', expected: undefined },
])('unusual amounts: $name', ({ name: _name, expected, ...values }) => {
  expect(findExceededMaximum(history, { ...entered, ...values })).toEqual(expected);
});

test('unusual amounts need three entries to compare with', () => {
  expect(findExceededMaximum(monthly([0, 155, 280]), { ...entered, amount: 9999 })).toBeUndefined();
});

test('an edited entry is not compared with itself', () => {
  const entries = monthly([0, 155, 280, 217, 2100]);
  const edited = { amount: 2100, date: new Date(2026, 4, 1), entryId: 'entry-4', meterId: 'power' };
  expect(findExceededMaximum(entries, edited)).toEqual({ days: 30, maximum: 300 });
});

test('the period of an amount starts on an earlier day when a replacement added entries on the same day', () => {
  const [last, ...earlier] = monthly([0, 155, 280, 217, 210]);
  const newMeter = { ...last!, id: 'new-meter', calculatedConsumption: 0 };
  const edited = { amount: 210, date: new Date(2026, 4, 1), entryId: last!.id, meterId: 'power' };
  expect(findExceededMaximum([newMeter, last!, ...earlier], edited)).toBeUndefined();
});
