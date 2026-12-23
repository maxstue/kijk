import { describe, expect, test } from 'vite-plus/test';

import type { Consumption } from '@/shared/types/domain';

import { createAnnualTable } from './annual-table';

describe('change of a year from the previous one', () => {
  const change = (year: Record<number, number>, previousYear: Record<number, number>) =>
    createAnnualTable(entries(year), entries(previousYear)).columns[0].change;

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
