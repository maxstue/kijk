import { expect, test } from 'vite-plus/test';

import type { Consumption, Meter, Resource } from '@/shared/types/domain';

import { calculateReadingConsumption, createReadingRows, findPreviousReading, getEntryDate } from './helpers';

const today = new Date(2026, 10, 12);

test.each([
  { year: 2026, month: 'november', expected: new Date(2026, 10, 12) },
  { year: 2026, month: 'october', expected: new Date(2026, 9, 31) },
  { year: 2024, month: 'february', expected: new Date(2024, 1, 29) },
  { year: 2025, month: 'december', expected: new Date(2025, 11, 31) },
] as const)('entries of $month $year start with today or the end of the month', ({ year, month, expected }) => {
  expect(getEntryDate(year, month, today)).toEqual(expected);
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

test.each([
  { name: 'difference', reading: { replaced: false, value: 120 }, expected: 20 },
  { name: 'lower value', reading: { replaced: false, value: 99 }, expected: undefined },
  { name: 'no value', reading: { replaced: false }, expected: undefined },
  {
    name: 'old and new meter',
    reading: { replaced: true, finalReading: 110, initialReading: 2, value: 7 },
    expected: 15,
  },
  { name: 'open final reading', reading: { replaced: true, initialReading: 0, value: 7 }, expected: undefined },
])('consumption since the previous reading: $name', ({ reading, expected }) => {
  expect(calculateReadingConsumption(reading, 100)).toBe(expected);
  expect(calculateReadingConsumption(reading, undefined)).toBeUndefined();
});

test('rows are sorted by room and leave out archived meters', () => {
  const resource = (id: string) => ({ id, name: id }) as Resource;
  const meter = (resourceId: string, name: string | null, room: string | null, isArchived = false) =>
    ({ id: `${resourceId}-${name}`, resourceId, name, room, isArchived }) as Meter;
  const rows = createReadingRows(
    [
      meter('Water', 'Warm', 'Kitchen'),
      meter('Water', 'Warm', 'Bathroom'),
      meter('Water', 'Cold', 'Bathroom'),
      meter('Electricity', null, null),
      meter('Gas', null, null, true),
    ],
    ['Water', 'Oil', 'Gas', 'Electricity'].map((name) => resource(name)),
  );

  expect(rows.map((row) => [row.resource.name, row.meter?.room, row.meter?.name])).toEqual([
    ['Electricity', null, null],
    ['Water', 'Bathroom', 'Cold'],
    ['Water', 'Bathroom', 'Warm'],
    ['Water', 'Kitchen', 'Warm'],
    ['Oil', undefined, undefined],
  ]);
});
