import type { Limit } from '@kijk/api/limits/types';

import { formatMonthYear } from '@/shared/utils/months';

/** The limit of a whole resource, or of one room of it. */
export interface SingleLimit extends Omit<Limit, 'rooms'> {
  /** Missing when the limit covers the whole resource. */
  room?: string;
}

/** Lists every limit of a resource followed by the limits of its rooms, each with its own evaluation. */
export function toSingleLimits(limits: Limit[]): SingleLimit[] {
  return limits.flatMap(({ rooms, ...limit }) => [limit, ...rooms.map((room) => ({ ...limit, ...room }))]);
}

/** Names the calendar period of a limit, e.g. "October 2026", "Q4 2026" or "2026". */
export function formatLimitPeriod({ period, periodStart }: Pick<Limit, 'period'> & { periodStart: string }) {
  const start = new Date(periodStart);
  const year = start.getUTCFullYear();
  switch (period) {
    case 'Month':
      return formatMonthYear(year, start.getUTCMonth() + 1);
    case 'Quarter':
      return `Q${Math.floor(start.getUTCMonth() / 3) + 1} ${year}`;
    case 'Year':
      return String(year);
  }
}
