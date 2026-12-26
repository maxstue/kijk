import type { Consumption, Meter } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

/** Gaps between entries that decide how often a meter is usually recorded. */
const COMPARED_GAPS = 12;

export interface MissingMeter {
  id: string;
  /** Name of the resource, with the meter when the resource has several. */
  label: string;
}

/** A past month with the meters that should have an entry by now. */
export interface MissingMonth {
  meters: MissingMeter[];
  /** Month from 1 to 12. */
  month: number;
  year: number;
}

/**
 * Finds the past months without an entry, latest first. A month counts as recorded with any entry, also one without
 * consumption. Only months after the latest entry of a meter are missing, because an entry contains the consumption
 * since the one before it. Archived meters and meters without entries are left out, and a meter that is usually
 * recorded less than once a month is only missing when its next entry is due.
 */
export function findMissingMonths(consumptions: Consumption[], meters: Meter[], today = new Date()): MissingMonth[] {
  const currentMonth = toMonthIndex(today.getFullYear(), today.getMonth() + 1);
  const entriesByMeter = Map.groupBy(consumptions, (item) => item.meter.id);
  const recorded = meters
    .filter((meter) => !meter.isArchived)
    .flatMap((meter) => {
      const entries = entriesByMeter.get(meter.id);
      return entries ? { entries, meter, resourceName: entries[0].resource.name } : [];
    })
    .toSorted(
      (left, right) =>
        left.resourceName.localeCompare(right.resourceName) ||
        getMeterLabel(left.meter).localeCompare(getMeterLabel(right.meter)),
    );
  const missing = new Map<number, MissingMeter[]>();

  for (const { entries, meter, resourceName } of recorded) {
    const hasSiblings = recorded.some(
      (other) => other.meter.id !== meter.id && other.meter.resourceId === meter.resourceId,
    );
    const label = hasSiblings ? `${resourceName} (${getMeterLabel(meter)})` : resourceName;
    const months = [...new Set(entries.map(getMonthIndex))].toSorted((left, right) => left - right);
    const interval = getUsualInterval(months);
    for (let month = months[months.length - 1] + interval; month < currentMonth; month += interval) {
      missing.set(month, [...(missing.get(month) ?? []), { id: meter.id, label }]);
    }
  }

  return [...missing]
    .toSorted(([left], [right]) => right - left)
    .map(([index, items]) => ({ meters: items, month: (index % 12) + 1, year: Math.floor(index / 12) }));
}

/** Median number of months between the latest entries; a month until there are two to compare. */
function getUsualInterval(months: number[]) {
  const gaps = months
    .slice(1)
    .map((month, index) => month - months[index])
    .slice(-COMPARED_GAPS)
    .toSorted((left, right) => left - right);
  return gaps[Math.floor(gaps.length / 2)] ?? 1;
}

/** Consecutive number of a month, so months can be compared across years. */
function toMonthIndex(year: number, month: number) {
  return year * 12 + month - 1;
}

/** Month of an entry; its date is a UTC calendar day. */
function getMonthIndex({ date }: Consumption) {
  return toMonthIndex(Number(date.slice(0, 4)), Number(date.slice(5, 7)));
}
