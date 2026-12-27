import { expect, test } from 'vite-plus/test';

import { getEntryDate, isFutureMonth } from './helpers';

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
