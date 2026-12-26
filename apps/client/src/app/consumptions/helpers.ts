import { differenceInCalendarDays, format, parseISO } from 'date-fns';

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

/** Shorter periods count as a week, because whole units say little about a few days. */
const MIN_PERIOD_DAYS = 7;
const MIN_COMPARED_ENTRIES = 3;
const UNUSUAL_FACTOR = 2;

const toCalendarDay = (consumption: Consumption) => parseISO(consumption.date.slice(0, 10));

interface EnteredConsumption {
  amount: number;
  date: Date;
  /** The entry being edited; it is not compared with itself. */
  entryId?: string;
  meterId?: string;
}

/**
 * Compares an amount with the highest daily consumption the meter had so far, so skipped months and seasons do not
 * count as unusual. Returns the highest amount to expect for the period, or `undefined` when the amount is plausible or
 * there are too few entries; expects `consumptions` newest first.
 */
export function findExceededMaximum(
  consumptions: Consumption[],
  { amount, date, entryId, meterId }: EnteredConsumption,
) {
  const entries = consumptions.filter((item) => item.meter.id === meterId);
  // Entries of the same day, such as the readings of a replaced meter, do not cover a period.
  const day = format(date, 'yyyy-MM-dd');
  const previous = entries.find((item) => item.id !== entryId && item.date.slice(0, 10) < day);
  if (!previous) {
    return undefined;
  }

  const dailyAmounts = entries.flatMap((item, index) => {
    const older = entries[index + 1];
    const days = older ? differenceInCalendarDays(toCalendarDay(item), toCalendarDay(older)) : 0;
    const consumed = Number(item.calculatedConsumption);
    return item.id !== entryId && days > 0 && consumed > 0 ? consumed / Math.max(days, MIN_PERIOD_DAYS) : [];
  });
  if (dailyAmounts.length < MIN_COMPARED_ENTRIES) {
    return undefined;
  }

  const days = Math.max(differenceInCalendarDays(date, toCalendarDay(previous)), MIN_PERIOD_DAYS);
  const maximum = Math.max(...dailyAmounts) * days;
  return amount > maximum * UNUSUAL_FACTOR ? { days, maximum } : undefined;
}
