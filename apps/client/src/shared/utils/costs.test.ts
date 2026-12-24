import type { Cost } from '@kijk/api/costs/types';
import { expect, test } from 'vite-plus/test';

import { findMonthCost, formatCoveredMonths, formatPeriod, getCostChange, getUnitPrice, sumYearCosts } from './costs';

function cost(firstMonth: string, lastMonth: string, amount: number, resourceId = 'power'): Cost {
  return {
    amount,
    consumption: 100,
    firstMonth: `${firstMonth}-01`,
    id: `${resourceId}-${firstMonth}`,
    lastMonth: `${lastMonth}-01`,
    note: null,
    resource: { color: '#f59e0b', icon: 'zap', id: resourceId, name: 'Electricity', unit: 'kWh' },
  };
}

test('formats one or several months', () => {
  expect(formatPeriod(cost('2026-12', '2026-12', 1))).toBe('Dec 2026');
  expect(formatPeriod(cost('2026-01', '2026-12', 1))).toMatch(/^Jan\s–\sDec 2026$/);
});

test('finds the cost that covers a month', () => {
  const costs = [cost('2025-10', '2026-02', 1), cost('2026-03', '2026-03', 2), cost('2026-04', '2026-04', 3, 'gas')];

  expect(findMonthCost(costs, 'power', 2026, 2)?.amount).toBe(1);
  expect(findMonthCost(costs, 'power', 2026, 3)?.amount).toBe(2);
  expect(findMonthCost(costs, 'power', 2026, 4)).toBeUndefined();
});

test('counts a cost in the year it ends in', () => {
  const costs = [cost('2025-10', '2026-09', 700), cost('2026-10', '2026-10', 50), cost('2026-10', '2026-10', 9, 'gas')];

  expect(sumYearCosts(costs, 'power', 2026)).toEqual({ amount: 750, consumption: 200, months: 13 });
  expect(sumYearCosts(costs, 'power', 2025)).toBeUndefined();
  const incomplete = { ...cost('2026-11', '2026-11', 50), consumption: null };
  expect(sumYearCosts([...costs, incomplete], 'power', 2026)?.consumption).toBeUndefined();
});

test('only compares complete years', () => {
  const year = (amount: number, months: number) => ({ amount, consumption: 1, months });

  expect(getCostChange(year(750, 12), year(600, 12))).toBe(0.25);
  expect(getCostChange(year(750, 11), year(600, 12))).toBeUndefined();
  expect(getCostChange(year(750, 12))).toBeUndefined();
});

test('names the covered months unless the year is complete', () => {
  const label = (months: number) => formatCoveredMonths({ amount: 1, months });

  expect([label(9), label(12), label(13)]).toEqual(['9 of 12 months', undefined, '13 months']);
});

test('has no average price without a complete consumption', () => {
  expect(getUnitPrice({ amount: 63, consumption: 210 })).toBeCloseTo(0.3);
  expect(getUnitPrice({ amount: 63, consumption: 0 })).toBeUndefined();
  expect(getUnitPrice({ amount: 63, consumption: null })).toBeUndefined();
});
