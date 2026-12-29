import type { AnnualSeries } from './types';

/** Whether a month of the selected year has not started yet; a reference year is always over. */
export function isUpcoming(series: AnnualSeries, year: number, monthIndex: number, now: Date) {
  return (
    !series.isReference && (year > now.getFullYear() || (year === now.getFullYear() && monthIndex > now.getMonth()))
  );
}

/** The value the chart draws for a month; `null` when there is none or the month has not started yet. */
export function getShownValue(series: AnnualSeries, year: number, monthIndex: number, now: Date) {
  return isUpcoming(series, year, monthIndex, now) ? null : (series.values[monthIndex] ?? null);
}
