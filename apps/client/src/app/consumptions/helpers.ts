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

/** Formats a month (1-12) in the browser's locale, e.g. "October", "November 2025" or, for phones, "Nov 2025". */
export function formatMonth(month: number, { short = false, year }: { short?: boolean; year?: number } = {}) {
  return new Date(year ?? 2000, month - 1).toLocaleDateString(undefined, {
    month: short ? 'short' : 'long',
    year: year === undefined ? undefined : 'numeric',
  });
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
