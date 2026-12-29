import type { Limit } from '@kijk/api/limits/types';

import type { LimitFormValues } from '@/app/limits/schemas';
import type { Meter } from '@/shared/types/domain';
import { getRoomKey } from '@/shared/utils/meters';

type RoomValues = LimitFormValues['rooms'];

/** The rooms of a resource with their saved limits. Saved rooms stay listed when their meters have moved. */
export function getRoomValues(meters: Meter[], resourceId: string, savedRooms: Limit['rooms'] = []): RoomValues {
  const saved = savedRooms.map(({ limit, room }) => ({ limit: Number(limit), room }));
  const ofMeters = meters.flatMap((meter) =>
    meter.resourceId === resourceId && meter.room ? [{ limit: null, room: meter.room }] : [],
  );
  const byRoom = Map.groupBy([...saved, ...ofMeters], ({ room }) => getRoomKey(room));
  return [...byRoom.values()].map(([first]) => first).toSorted((left, right) => left.room.localeCompare(right.room));
}

/** Adds up the limits of the rooms, without the rounding errors of binary fractions. */
export function sumRooms(rooms: RoomValues) {
  return Number(rooms.reduce((total, { limit }) => total + (limit || 0), 0).toFixed(6));
}

/** The rooms that have a limit, as the API expects them. */
export function getRoomLimits(rooms: LimitFormValues['rooms']) {
  return rooms.flatMap(({ limit, room }) => (limit === null ? [] : [{ limit, room }]));
}
