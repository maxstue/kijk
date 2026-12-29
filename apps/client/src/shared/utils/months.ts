import { MONTHS, type Months } from '@kijk/api/months';
import { z } from 'zod';

import { AppError } from '@/shared/types/errors/app-error';

/** Zod schema of the English month names used in URLs and the API. */
export const monthSchema = z.enum(MONTHS);

/** An English month name. */
export type { Months } from '@kijk/api/months';

/** Returns the month name of a 0-based month index; throws for invalid indexes. */
export function getMonthFromIndex(index: number): Months {
  const month = MONTHS[index];
  if (month === undefined) {
    throw new AppError({ message: `Invalid month index: ${index}`, type: 'UNKNOWN' });
  }
  return month;
}

/** Returns the month name of a date. */
export const getMonthFromDate = (date: Date) => getMonthFromIndex(date.getMonth());

/**
 * Gets the one-based month number from an English month name.
 *
 * @param month The month string.
 * @returns The month number (1-12), or throws if the month is invalid.
 */
export function getMonthNumber(month: string) {
  const parsed = monthSchema.safeParse(month);
  if (parsed.success) {
    return MONTHS.indexOf(parsed.data) + 1;
  }
  throw new AppError({ message: `The given string "${month}" is not a valid month`, type: 'UNKNOWN' });
}

const monthYearFormatter = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });

/** Formats a month (1-12) and year in the browser's locale, e.g. "October 2026". */
export function formatMonthYear(year: number, month: number) {
  return monthYearFormatter.format(new Date(year, month - 1));
}

const monthFormatter = new Intl.DateTimeFormat(undefined, { month: 'long' });

/** Formats a month (1-12) in the browser's locale, e.g. "October". */
export function formatMonth(month: number) {
  return monthFormatter.format(new Date(2000, month - 1));
}

/** Shifts a month (1-12) by `delta` months across year boundaries. */
export function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(year, month - 1 + delta, 1);
  return { month: date.getMonth() + 1, year: date.getFullYear() };
}

/** Formats a month (1-12) as the ISO date of its first day, e.g. `2026-10-01`. */
export function toMonthStart(year: number, month: number) {
  return `${year}-${String(month).padStart(2, '0')}-01`;
}
