import type { Limit } from '@kijk/api/limits/types';

/** The limit of a whole resource, or of one room of it. */
export interface SingleLimit extends Omit<Limit, 'rooms'> {
  /** Missing when the limit covers the whole resource. */
  room?: string;
}

/** Lists every limit of a resource followed by the limits of its rooms, each with its own evaluation. */
export function toSingleLimits(limits: Limit[]): SingleLimit[] {
  return limits.flatMap(({ rooms, ...limit }) => [limit, ...rooms.map((room) => ({ ...limit, ...room }))]);
}
