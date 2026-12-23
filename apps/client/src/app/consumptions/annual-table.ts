import { MONTHS } from '@kijk/api/months';

import type { Consumption } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

/** A resource or meter of the year table. */
export interface AnnualColumn {
  /** Relative change from the previous year; `undefined` when there is nothing to compare with. */
  change?: number;
  id: string;
  label: string;
  /** Consumption per month, January first; `undefined` for months without entries. */
  months: Array<number | undefined>;
  resource: Consumption['resource'];
  total: number;
}

/** Consumption of a year by month. */
export interface AnnualTable {
  /** Whether the columns are the meters of one resource and their total. */
  byMeter: boolean;
  columns: AnnualColumn[];
}

/**
 * Creates the year table: one column per resource, or one per meter and their total when all entries belong to the same
 * resource.
 */
export function createAnnualTable(consumptions: Consumption[], previousYear: Consumption[]): AnnualTable {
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
): AnnualColumn[] {
  const previousById = Map.groupBy(previousYear, getId);
  return [...Map.groupBy(consumptions, getId)]
    .map(([id, entries]) => {
      const months = sumByMonth(entries);
      return {
        change: getChange(months, sumByMonth(previousById.get(id) ?? [])),
        id,
        label: getLabel(entries[0]),
        months,
        resource: entries[0].resource,
        total: sum(months),
      };
    })
    .toSorted((left, right) => left.label.localeCompare(right.label));
}

function sumByMonth(consumptions: Consumption[]) {
  // The date of an entry is a UTC calendar day.
  const byMonth = Map.groupBy(consumptions, (item) => Number(item.date.slice(5, 7)));
  return MONTHS.map((_, index) =>
    byMonth.get(index + 1)?.reduce((total, item) => total + Number(item.calculatedConsumption), 0),
  );
}

/**
 * Compares the period both years cover: from the first consumption of the previous year to the last month both have
 * reached. Months without entries in between stay included, because the next reading contains their consumption.
 */
function getChange(months: AnnualColumn['months'], previousMonths: AnnualColumn['months']) {
  const start = previousMonths.findIndex(Boolean);
  const end = Math.min(getLastMonth(months), getLastMonth(previousMonths)) + 1;
  if (start === -1 || start >= end) {
    return undefined;
  }

  const previousTotal = sum(previousMonths.slice(start, end));
  return previousTotal === 0 ? undefined : sum(months.slice(start, end)) / previousTotal - 1;
}

function getLastMonth(months: AnnualColumn['months']) {
  return months.findLastIndex((value) => value !== undefined);
}

function sum(values: AnnualColumn['months']) {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}
