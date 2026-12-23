import { expect, test } from 'vite-plus/test';

import type { Consumption, Meter, Resource } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';

import { calculateReadingConsumption, createReadingRows, getInitialValueType } from './helpers';

const absolute = { valueType: ValueTypes.ABSOLUTE };

test.each([
  { name: 'difference', reading: { ...absolute, replaced: false, value: 120 }, expected: 20 },
  { name: 'lower value', reading: { ...absolute, replaced: false, value: 99 }, expected: undefined },
  { name: 'no value', reading: { ...absolute, replaced: false }, expected: undefined },
  {
    name: 'old and new meter',
    reading: { ...absolute, replaced: true, finalReading: 110, initialReading: 2, value: 7 },
    expected: 15,
  },
  {
    name: 'open final reading',
    reading: { ...absolute, replaced: true, initialReading: 0, value: 7 },
    expected: undefined,
  },
])('consumption since the previous reading: $name', ({ reading, expected }) => {
  expect(calculateReadingConsumption(reading, 100)).toBe(expected);
  expect(calculateReadingConsumption(reading, undefined)).toBeUndefined();
});

test('an amount is the consumption, with or without a previous reading', () => {
  const reading = { replaced: false, value: 20, valueType: ValueTypes.RELATIVE };
  expect(calculateReadingConsumption(reading, 100)).toBe(20);
  expect(calculateReadingConsumption(reading)).toBe(20);
});

test('a meter starts with the type of its latest entry', () => {
  const entry = (meterId: string, valueType: Consumption['valueType']) =>
    ({ meter: { id: meterId }, valueType }) as Consumption;
  const consumptions = [entry('pellets', 'Relative'), entry('power', 'Absolute'), entry('power', 'Relative')];

  expect(getInitialValueType(consumptions, 'pellets')).toBe('Relative');
  expect(getInitialValueType(consumptions, 'power')).toBe('Absolute');
  expect(getInitialValueType(consumptions, undefined)).toBe('Absolute');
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
