import { MONTHS } from '@kijk/api/months';
import { format } from 'date-fns';

import type { Consumption, Meter } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';
import type { Months } from '@/shared/utils/months';
import { getMonthNumber } from '@/shared/utils/months';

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

/** Meters an entry of the resource can use: the active ones and the one it already belongs to. */
export function getSelectableMeters(meters: Meter[], resourceId?: string, currentMeterId?: string) {
  return meters.filter(
    (meter) => meter.resourceId === resourceId && (!meter.isArchived || meter.id === currentMeterId),
  );
}

/** Date a new entry starts with: the last day of the month, but at most today. */
export function getEntryDate(year: number, month: Months, today = new Date()) {
  const lastDay = new Date(year, getMonthNumber(month), 0);
  return lastDay < today ? lastDay : today;
}

/** Latest entry of the meter up to `date` that has a meter reading; expects `consumptions` newest first. */
export function findPreviousReading(consumptions: Consumption[], meterId?: string, date?: Date) {
  const lastDay = date ? format(date, 'yyyy-MM-dd') : '';
  return consumptions.find(
    (item) => item.meter.id === meterId && item.date.slice(0, 10) <= lastDay && item.calculatedMeterReading != null,
  );
}

/** Sums the calculated consumption of the entries. */
export function sumConsumption(consumptions: Consumption[]) {
  return consumptions.reduce((sum, item) => sum + Number(item.calculatedConsumption), 0);
}

/** Zero-based month of an entry; its date is a UTC calendar day. */
export function getMonthIndex(consumption: Consumption) {
  return Number(consumption.date.slice(5, 7)) - 1;
}

/**
 * Creates the columns of the year table: one per resource, or one per meter and their total when all entries belong to
 * the same resource.
 */
export function createAnnualColumns(consumptions: Consumption[], previousYear: Consumption[]): AnnualColumn[] {
  const resources = createColumns(
    consumptions,
    previousYear,
    (item) => item.resource.id,
    (item) => item.resource.name,
  );
  const meters = createColumns(
    consumptions,
    previousYear,
    (item) => item.meter.id,
    (item) => getMeterLabel(item.meter),
  );
  return resources.length === 1 && meters.length > 1 ? [...meters, { ...resources[0], label: 'Total' }] : resources;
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
  const byMonth = Map.groupBy(consumptions, getMonthIndex);
  return MONTHS.map((_, index) => {
    const entries = byMonth.get(index);
    return entries && sumConsumption(entries);
  });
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
