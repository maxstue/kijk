import { format } from 'date-fns';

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

/** Latest entry of the meter up to `date` that has a meter reading; expects `consumptions` newest first. */
export function findPreviousReading(consumptions: Consumption[], meterId?: string, date?: Date) {
  const lastDay = date ? format(date, 'yyyy-MM-dd') : '';
  return consumptions.find(
    (item) => item.meter.id === meterId && item.date.slice(0, 10) <= lastDay && item.calculatedMeterReading != null,
  );
}

/** Latest reading before the edited `entry` if it moves to `date` and `meterId`; expects `consumptions` newest first. */
export function findReadingBefore(consumptions: Consumption[], entry: Consumption, date: Date, meterId?: string) {
  const isSameDay = format(date, 'yyyy-MM-dd') === entry.date.slice(0, 10);
  // On its own day, only entries recorded before it come first.
  const others = isSameDay
    ? consumptions.slice(consumptions.findIndex((item) => item.id === entry.id) + 1)
    : consumptions.filter((item) => item.id !== entry.id);
  return findPreviousReading(others, meterId, date);
}
