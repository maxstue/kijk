import { differenceInCalendarMonths, parseISO } from 'date-fns';

import type { Consumption, Meter } from '@/shared/types/domain';

/**
 * Active meters whose next entry is overdue at the end of the last month. It is due after the usual number of months
 * between their entries, so a meter that is read once a year is not missing every month. Meters without entries are
 * left out.
 */
export function findMissingMeters(consumptions: Consumption[], meters: Meter[], today = new Date()) {
  const entriesByMeter = Map.groupBy(consumptions, (item) => item.meter.id);
  return meters.filter((meter) => {
    const entries = entriesByMeter.get(meter.id);
    if (meter.isArchived || !entries) {
      return false;
    }
    const months = [...new Set(entries.map(({ date }) => date.slice(0, 7)))].toSorted().map((month) => parseISO(month));
    return differenceInCalendarMonths(today, months[months.length - 1]) > getUsualInterval(months);
  });
}

/** Median number of months between entries, so a forgotten month does not count; one month without any to compare. */
function getUsualInterval(months: Date[]) {
  const gaps = months
    .slice(1)
    .map((month, index) => differenceInCalendarMonths(month, months[index]))
    .toSorted((left, right) => left - right);
  return gaps[Math.floor(gaps.length / 2)] ?? 1;
}
