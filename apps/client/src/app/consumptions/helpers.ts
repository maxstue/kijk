import { format } from 'date-fns';

import type { Consumption, Meter, Resource } from '@/shared/types/domain';
import type { Months } from '@/shared/utils/months';
import { getMonthNumber } from '@/shared/utils/months';

/** A resource's consumptions of a year with their total. */
export interface AnnualResourceSummary {
  entries: Consumption[];
  entryCount: number;
  resource: Consumption['resource'];
  totalValue: number;
}

interface PendingAnnualResourceSummary extends Omit<AnnualResourceSummary, 'totalValue'> {
  recordedConsumption: number;
}

/** Meters an entry of the resource can use: the active ones and the one it already belongs to. */
export function getSelectableMeters(meters: Meter[], resourceId?: string, currentMeterId?: string) {
  return meters.filter(
    (meter) => meter.resourceId === resourceId && (!meter.isArchived || meter.id === currentMeterId),
  );
}

/** Date a new entry starts with: today in the current month, otherwise the last day of the month. */
export function getEntryDate(year: number, month: Months, today = new Date()) {
  const monthIndex = getMonthNumber(month) - 1;
  const isCurrentMonth = today.getFullYear() === year && today.getMonth() === monthIndex;
  return new Date(year, isCurrentMonth ? monthIndex : monthIndex + 1, isCurrentMonth ? today.getDate() : 0);
}

/** Latest entry of the meter up to `date` that has a meter reading; expects `consumptions` newest first. */
export function findPreviousReading(consumptions: Consumption[], meterId?: string, date?: Date) {
  const lastDay = date ? format(date, 'yyyy-MM-dd') : '';
  return consumptions.find(
    (item) => item.meter.id === meterId && item.date.slice(0, 10) <= lastDay && item.calculatedMeterReading != null,
  );
}

/** A meter to read; `meter` is missing while the resource has no entries yet. */
export interface ReadingRow {
  meter?: Meter;
  resource: Resource;
}

/** Rows of the readings form: every active meter by room, then the resources that have no meter yet. */
export function createReadingRows(meters: Meter[], resources: Resource[]): ReadingRow[] {
  const byName = resources.toSorted((left, right) => left.name.localeCompare(right.name));
  const metered = byName.flatMap((resource) =>
    getSelectableMeters(meters, resource.id)
      .toSorted((left, right) => (left.name ?? '').localeCompare(right.name ?? ''))
      .map((meter) => ({ meter, resource })),
  );
  const unused = byName.filter((resource) => meters.every((meter) => meter.resourceId !== resource.id));

  return [
    ...metered.toSorted((left, right) => (left.meter.room ?? '').localeCompare(right.meter.room ?? '')),
    ...unused.map((resource) => ({ resource })),
  ];
}

/** Entered values of one meter. */
interface ReadingValues {
  finalReading?: number;
  initialReading?: number;
  replaced: boolean;
  value?: number;
}

/** Consumption since the previous reading, or `undefined` while values are missing or too low. */
export function calculateReadingConsumption(reading: ReadingValues, previous?: number) {
  const { finalReading, initialReading, replaced, value } = reading;
  if (value === undefined || previous === undefined) {
    return undefined;
  }
  if (!replaced) {
    return value >= previous ? value - previous : undefined;
  }
  if (finalReading === undefined || initialReading === undefined) {
    return undefined;
  }
  return finalReading >= previous && value >= initialReading
    ? finalReading - previous + (value - initialReading)
    : undefined;
}

/** Groups consumptions by resource, sorts each group newest first and sums the calculated consumption. */
export function createAnnualResourceSummaries(consumptions: Consumption[]): AnnualResourceSummary[] {
  const summaries = new Map<string, PendingAnnualResourceSummary>();

  for (const consumption of consumptions) {
    const existing = summaries.get(consumption.resource.id);
    const calculatedConsumption = Number(consumption.calculatedConsumption);

    if (existing) {
      existing.entries.push(consumption);
      existing.entryCount += 1;
      existing.recordedConsumption += Number.isFinite(calculatedConsumption) ? calculatedConsumption : 0;
      continue;
    }

    summaries.set(consumption.resource.id, {
      entries: [consumption],
      entryCount: 1,
      recordedConsumption: Number.isFinite(calculatedConsumption) ? calculatedConsumption : 0,
      resource: consumption.resource,
    });
  }

  return [...summaries.values()]
    .map((summary) => {
      const entries = summary.entries.toSorted((left, right) => right.date.localeCompare(left.date));
      // Readings of several meters have no common value; the total is their consumption then.
      const hasOneMeter = entries.every((entry) => entry.meter.id === entries[0].meter.id);
      const latestReadingEntry = hasOneMeter
        ? entries.find((entry) => entry.calculatedMeterReading != null)
        : undefined;
      const numericMeterReading = Number(latestReadingEntry?.calculatedMeterReading);
      const latestMeterReading = Number.isFinite(numericMeterReading) ? numericMeterReading : undefined;

      const { recordedConsumption, ...resourceSummary } = summary;

      return {
        ...resourceSummary,
        entries,
        totalValue: latestMeterReading ?? recordedConsumption,
      } satisfies AnnualResourceSummary;
    })
    .sort((left, right) => left.resource.name.localeCompare(right.resource.name));
}
