import type { Meter } from '@/shared/types/domain';

/** Label of a meter: room and name, or a fallback for the meter that was created with the first entry. */
export function getMeterLabel(meter: Pick<Meter, 'name' | 'room'>) {
  return [meter.room, meter.name].filter(Boolean).join(' · ') || 'Unnamed meter';
}

/** Identifies a room regardless of its case, as the API does; `null` without a room. */
export function getRoomKey(room?: string | null) {
  return room?.toLowerCase() || null;
}
