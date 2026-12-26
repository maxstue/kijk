import { MONTHS } from '@kijk/api/months';

import { getEntryMonth } from '@/app/consumptions/helpers';
import type { Consumption } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

/** A resource or meter of the year table. */
export interface YearColumn {
  /** Relative change from the previous year; `undefined` when there is nothing to compare with. */
  change?: number;
  /** Entries per month, January first. */
  entries: Consumption[][];
  id: string;
  label: string;
  /** Consumption per month, January first; `undefined` for months without entries. */
  months: Array<number | undefined>;
  resource: Consumption['resource'];
  total: number;
}

/** Consumption of a year by month. */
export interface YearTable {
  /** Whether the columns are the meters of one resource and their total. */
  byMeter: boolean;
  columns: YearColumn[];
}

/**
 * Creates the year table: one column per resource, or one per meter and their total when all entries belong to the same
 * resource.
 */
export function createYearTable(consumptions: Consumption[], previousYear: Consumption[]): YearTable {
  const resources = createColumns(
    consumptions,
    previousYear,
    (item) => item.resource.id,
    (item) => item.resource.name,
  );
  if (resources.length !== 1) {
    return { byMeter: false, columns: resources };
  }

  const meters = createColumns(
    consumptions,
    previousYear,
    (item) => item.meter.id,
    (item) => getMeterLabel(item.meter),
  );
  return meters.length > 1
    ? { byMeter: true, columns: [...meters, { ...resources[0], label: 'Total' }] }
    : { byMeter: false, columns: resources };
}

function createColumns(
  consumptions: Consumption[],
  previousYear: Consumption[],
  getId: (consumption: Consumption) => string,
  getLabel: (consumption: Consumption) => string,
): YearColumn[] {
  const previousById = Map.groupBy(previousYear, getId);
  return [...Map.groupBy(consumptions, getId)]
    .map(([id, items]) => {
      const entries = groupByMonth(items);
      const months = entries.map(sumEntries);
      return {
        change: getChange(months, groupByMonth(previousById.get(id) ?? []).map(sumEntries)),
        entries,
        id,
        label: getLabel(items[0]),
        months,
        resource: items[0].resource,
        total: sum(months),
      };
    })
    .toSorted((left, right) => left.label.localeCompare(right.label));
}

function groupByMonth(consumptions: Consumption[]) {
  const byMonth = Map.groupBy(consumptions, getEntryMonth);
  return MONTHS.map((_, index) => byMonth.get(index + 1) ?? []);
}

/** Consumption of the entries; `undefined` without entries, which is not the same as none consumed. */
function sumEntries(entries: Consumption[]) {
  return entries.length === 0
    ? undefined
    : entries.reduce((total, item) => total + Number(item.calculatedConsumption), 0);
}

/**
 * Compares the period both years cover: from the first consumption of the previous year to the last month both have
 * reached. Months without entries in between stay included, because the next reading contains their consumption.
 */
function getChange(months: YearColumn['months'], previousMonths: YearColumn['months']) {
  const start = previousMonths.findIndex(Boolean);
  const end = Math.min(getLastMonth(months), getLastMonth(previousMonths)) + 1;
  if (start === -1 || start >= end) {
    return undefined;
  }

  const previousTotal = sum(previousMonths.slice(start, end));
  return previousTotal === 0 ? undefined : sum(months.slice(start, end)) / previousTotal - 1;
}

function getLastMonth(months: YearColumn['months']) {
  return months.findLastIndex((value) => value !== undefined);
}

function sum(values: YearColumn['months']) {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}
