import type { ConsumptionReference } from '@kijk/api/consumptions/types';

import type { Consumption, Meter } from '@/shared/types/domain';
import type { Months } from '@/shared/utils/months';
import { getMonthNumber } from '@/shared/utils/months';

/** Meters an entry of the resource can use: the active ones and the one it already belongs to. */
export function getSelectableMeters(meters: Meter[], resourceId?: string, currentMeterId?: string) {
  return meters.filter(
    (meter) => meter.resourceId === resourceId && (!meter.isArchived || meter.id === currentMeterId),
  );
}

/** Month (1-12) of an entry; its date is a UTC calendar day. */
export function getEntryMonth(consumption: Consumption) {
  return Number(consumption.date.slice(5, 7));
}

/** Date a new entry starts with: the last day of the month, but at most today. */
export function getEntryDate(year: number, month: Months, today = new Date()) {
  const lastDay = new Date(year, getMonthNumber(month), 0);
  return lastDay < today ? lastDay : today;
}

/** Whether the month has not started yet. */
export function isFutureMonth(year: number, month: Months, today = new Date()) {
  return new Date(year, getMonthNumber(month) - 1) > today;
}

/** What an entry of the meter is compared with; missing while the meter has no entries. */
export function findReference(references: ConsumptionReference[] = [], meterId?: string) {
  return references.find((item) => item.meterId === meterId);
}
