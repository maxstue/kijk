import { describe, expect, test } from 'vite-plus/test';

import type { Consumption } from '@/shared/types/domain';
import type { SingleLimit } from '@/shared/utils/limits';

import { createYearTable, findReachedLimits, isTotal } from './year-table';

test('keeps the entries behind the sum of each month', () => {
  const entry = (id: string, date: string, calculatedConsumption: number) =>
    ({
      calculatedConsumption,
      date: `${date}T00:00:00Z`,
      id,
      meter: { id: 'meter' },
      resource: { id: 'water', name: 'Water' },
    }) as Consumption;

  const [{ entries, months }] = createYearTable(
    [entry('late', '2026-03-31', 20), entry('early', '2026-03-01', 10), entry('unused', '2026-01-31', 0)],
    [],
  ).columns;

  expect(entries).toHaveLength(12);
  expect(entries.slice(0, 3).map((items) => items.map(({ id }) => id))).toEqual([['unused'], [], ['late', 'early']]);
  // An entry without consumption is not the same as no entry.
  expect(months.slice(0, 3)).toEqual([0, undefined, 30]);
});

describe('rooms of a single resource', () => {
  const entry = (room: string | null, name: string, calculatedConsumption: number) =>
    ({
      calculatedConsumption,
      date: '2026-01-31T00:00:00Z',
      id: `${room}-${name}`,
      meter: { id: `${room}-${name}`, name, room },
      resource: { id: 'water', name: 'Water' },
    }) as Consumption;
  const limit = (room: string | undefined, values: Partial<SingleLimit> = {}) =>
    ({
      active: true,
      history: [
        { actualValue: 120, isExceeded: true, periodStart: '2026-01-01T00:00:00Z' },
        { isExceeded: false, periodStart: '2026-02-01T00:00:00Z' },
      ],
      limit: 40,
      period: 'Month',
      resource: { id: 'water' },
      room,
      ...values,
    }) as SingleLimit;
  const labels = (entries: Consumption[]) => createYearTable(entries, []).columns.map(({ label }) => label);
  const bathroomAndKitchen = [
    entry('Bathroom', 'Cold', 30),
    entry('Bathroom', 'Warm', 10),
    entry('Kitchen', 'Sink', 5),
    entry(null, 'Garden', 7),
  ];

  test('have a total when there are several meters in it and other rooms', () => {
    expect(labels(bathroomAndKitchen)).toEqual([
      'Bathroom · Cold',
      'Bathroom · Warm',
      'Bathroom · Total',
      'Garden',
      'Kitchen · Sink',
      'Total',
    ]);
    expect(createYearTable(bathroomAndKitchen, []).columns[2].total).toBe(40);
    expect(labels(bathroomAndKitchen.slice(0, 2))).toEqual(['Bathroom · Cold', 'Bathroom · Warm', 'Total']);
  });

  test('are compared only with the same resource of the previous year', () => {
    const power = { ...entry('Bathroom', 'Heater', 180), resource: { id: 'power', name: 'Power' } } as Consumption;
    const { columns } = createYearTable(bathroomAndKitchen, [...bathroomAndKitchen, power]);

    expect(columns.map(({ change }) => change)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  test('leave one column per room and the overall total as totals', () => {
    const { columns } = createYearTable(bathroomAndKitchen, []);

    expect(columns.filter(isTotal).map(({ label }) => label)).toEqual(['Bathroom · Total', 'Kitchen · Sink', 'Total']);
  });

  test('are the same regardless of case', () => {
    const entries = [entry('Bathroom', 'Cold', 60), entry('bathroom', 'Warm', 60), entry('Kitchen', 'Sink', 5)];
    const { columns } = createYearTable(entries, []);

    expect(
      columns.filter((column) => findReachedLimits(column, [limit('BATHROOM')], 2026, 0)?.onlyRooms === false),
    ).toEqual([expect.objectContaining({ label: 'Bathroom · Total', total: 120 })]);
  });

  test('compare their limit with the column that shows the whole room', () => {
    const reached = (entries: Consumption[], limits: SingleLimit[]) =>
      createYearTable(entries, [])
        .columns.filter((column) => findReachedLimits(column, limits, 2026, 0)?.onlyRooms === false)
        .map(({ label }) => label);

    expect(reached(bathroomAndKitchen, [limit('Bathroom')])).toEqual(['Bathroom · Total']);
    expect(reached(bathroomAndKitchen, [limit('Kitchen')])).toEqual(['Kitchen · Sink']);
    expect(reached(bathroomAndKitchen, [limit(undefined)])).toEqual(['Total']);
    expect(
      reached(bathroomAndKitchen, [
        limit(undefined, { active: false }),
        limit(undefined, { history: [] }),
        limit(undefined, { period: 'Year' }),
      ]),
    ).toEqual([]);
  });

  test('show in the whole resource which rooms reach their limit while it does not reach its own', () => {
    const total = createYearTable(bathroomAndKitchen, []).columns.at(-1)!;
    const bathroom = limit('Bathroom');
    const kitchen = limit('Kitchen', { limit: 5 });

    expect(findReachedLimits(total, [bathroom, kitchen], 2026, 0)).toEqual({
      limits: [
        { actualValue: 120, limit: 5, room: 'Kitchen' },
        { actualValue: 120, limit: 40, room: 'Bathroom' },
      ],
      onlyRooms: true,
    });
    expect(findReachedLimits(total, [bathroom, limit(undefined)], 2026, 0)).toMatchObject({ onlyRooms: false });
    expect(findReachedLimits(total, [bathroom], 2026, 1)).toBeUndefined();

    // The limit of a room stays one, even if the resource has no other room.
    const onlyBathroom = createYearTable(bathroomAndKitchen.slice(0, 2), []).columns.at(-1)!;
    expect(findReachedLimits(onlyBathroom, [bathroom], 2026, 0)).toMatchObject({ onlyRooms: true });
  });
});

describe('change of a year from the previous one', () => {
  const change = (year: Record<number, number>, previousYear: Record<number, number>) =>
    createYearTable(entries(year), entries(previousYear)).columns[0].change;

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
