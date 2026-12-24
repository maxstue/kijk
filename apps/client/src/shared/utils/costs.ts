import type { Cost } from '@kijk/api/costs/types';

import { formatUnitPrice } from '@/shared/utils/format';
import { toMonthStart } from '@/shared/utils/months';

/** Costs of a resource in a year. */
export interface YearCost {
  amount: number;
  /** Consumption in the months the costs cover; missing while it is incomplete for one of them. */
  consumption?: number;
  /** Number of months the costs cover. */
  months: number;
}

const periodFormatter = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });

/** Formats the months of a cost, e.g. "Dec 2026" or "Jan – Dec 2026". */
export function formatPeriod({ firstMonth, lastMonth }: Pick<Cost, 'firstMonth' | 'lastMonth'>) {
  return periodFormatter.formatRange(toDate(firstMonth), toDate(lastMonth));
}

/** The cost that covers the month (1-12) of a resource; costs of a resource never overlap. */
export function findMonthCost(costs: Cost[], resourceId: string, year: number, month: number) {
  const monthStart = toMonthStart(year, month);
  return costs.find(
    (cost) => cost.resource.id === resourceId && cost.firstMonth <= monthStart && monthStart <= cost.lastMonth,
  );
}

/** Costs that count for a year: a bill across the turn of the year belongs to the year it ends in. */
export function getYearCosts(costs: Cost[], year: number) {
  return costs.filter((cost) => cost.lastMonth.startsWith(`${year}-`));
}

/** Sums the costs of a resource in a year; `undefined` without any. */
export function sumYearCosts(costs: Cost[], resourceId: string, year: number): YearCost | undefined {
  const yearCosts = getYearCosts(costs, year).filter((cost) => cost.resource.id === resourceId);
  if (yearCosts.length === 0) {
    return undefined;
  }

  return {
    amount: yearCosts.reduce((total, cost) => total + Number(cost.amount), 0),
    consumption: yearCosts.some((cost) => cost.consumption === null)
      ? undefined
      : yearCosts.reduce((total, cost) => total + Number(cost.consumption), 0),
    months: yearCosts.reduce((total, cost) => total + countMonths(cost), 0),
  };
}

/** Relative change from the previous year; only between complete years, because a missing bill would look cheaper. */
export function getCostChange(current?: YearCost, previous?: YearCost) {
  return current?.months === 12 && previous?.months === 12 ? current.amount / previous.amount - 1 : undefined;
}

/** Names the months the costs of a year cover, e.g. "9 of 12 months"; `undefined` for a complete year. */
export function formatCoveredMonths({ months }: YearCost) {
  if (months === 12) {
    return undefined;
  }
  return months < 12 ? `${months} of 12 months` : `${months} months`;
}

/** Average price per unit; `undefined` without or with an incomplete consumption. */
export function getUnitPrice({ amount, consumption }: Pick<Cost, 'amount'> & Partial<Pick<Cost, 'consumption'>>) {
  return Number(consumption) > 0 ? Number(amount) / Number(consumption) : undefined;
}

/** Formats the average price of a cost, e.g. "Ø 0,30 €/kWh"; `undefined` when it is unknown. */
export function formatCostUnitPrice(cost: Cost) {
  const unitPrice = getUnitPrice(cost);
  return unitPrice === undefined ? undefined : `Ø ${formatUnitPrice(unitPrice)}/${cost.resource.unit}`;
}

function countMonths({ firstMonth, lastMonth }: Cost) {
  const [first, last] = [toDate(firstMonth), toDate(lastMonth)];
  return (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth() + 1;
}

function toDate(month: string) {
  return new Date(`${month}T00:00:00`);
}
