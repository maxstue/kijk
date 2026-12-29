import type { TodoRepeat } from '@kijk/api/todos/types';
import { addDays, parseISO, startOfWeek } from 'date-fns';

import { toDay } from '@/shared/utils/days';

const dayFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const longDayFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
const weekdayFormatter = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const weekFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const shortDateFormatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const nameListFormatter = new Intl.ListFormat('en');

/** The seven days of the week around a day, starting on Monday. */
export function getWeek(day: string) {
  const monday = startOfWeek(parseISO(day), { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => toDay(addDays(monday, index)));
}

/** Formats a day with its weekday, e.g. "Sat, Jan 9". */
export const formatDay = (day: string) => dayFormatter.format(parseISO(day));

/** Formats a day with its full weekday, e.g. "Saturday, January 9". */
export const formatLongDay = (day: string) => longDayFormatter.format(parseISO(day));

/** Formats only the weekday of a day, e.g. "Sat". */
export const formatWeekday = (day: string) => weekdayFormatter.format(parseISO(day));

/** Formats the days from the first to the last one, e.g. "Jan 4 – 10, 2027". */
export const formatDayRange = (start: string, end: string) => weekFormatter.formatRange(parseISO(start), parseISO(end));

/** Formats the days without the year, which a formatted range would add around New Year, e.g. "Jan 4 – Jan 10". */
export const formatShortDayRange = (start: string, end: string) =>
  [start, end].map((day) => shortDateFormatter.format(parseISO(day))).join(' – ');

/** Joins names, e.g. "Max and Lena". */
export const formatNames = (names: string[]) => nameListFormatter.format(names);

/** Describes a repetition, e.g. "Every 2 weeks". */
export function formatRepeat(repeat: TodoRepeat | null) {
  if (!repeat) {
    return 'Once';
  }
  const unit = repeat.unit.toLowerCase();
  return Number(repeat.interval) === 1 ? `Every ${unit}` : `Every ${repeat.interval} ${unit}s`;
}

/** Since when a todo is overdue: the weekday within the last week, or else the date. */
export function formatOverdue(dueOn: string, today: string) {
  return `since ${dueOn > toDay(addDays(parseISO(today), -7)) ? formatWeekday(dueOn) : formatDay(dueOn)}`;
}
