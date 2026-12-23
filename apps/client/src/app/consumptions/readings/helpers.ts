import { getSelectableMeters } from '@/app/consumptions/helpers';
import type { Meter, Resource } from '@/shared/types/domain';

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
