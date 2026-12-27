import { Badge } from '@kijk/ui/components/badge';
import { RefreshCcw } from 'lucide-react';

import { MonthEntryActions } from '@/app/consumptions/overview/month-entry-actions';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { formatEntryDate } from '@/shared/utils/format';
import { getRoomKey } from '@/shared/utils/meters';

interface Props {
  entries: Consumption[];
}

/** Entries of one resource in a month, grouped by the room of their meter with its total. */
export function MonthEntries({ entries }: Props) {
  const sorted = entries.toSorted(
    (left, right) =>
      (left.meter.name ?? '').localeCompare(right.meter.name ?? '') || left.date.localeCompare(right.date),
  );
  const rooms = [...Map.groupBy(sorted, (entry) => getRoomKey(entry.meter.room))]
    .map(([key, roomEntries]) => ({
      key,
      room: roomEntries[0].meter.room ?? '',
      roomEntries,
    }))
    .toSorted((left, right) => left.room.localeCompare(right.room));

  return (
    <div className='space-y-3 py-3 pr-4 pl-4 sm:pl-12'>
      {rooms.map(({ key, room, roomEntries }) => (
        <section key={key} aria-label={room || 'Without a room'}>
          {/* The heading only helps when there are rooms to tell apart. */}
          {room || rooms.length > 1 ? (
            <h4 className='text-muted-foreground flex justify-between gap-4 text-xs font-medium'>
              {room || 'Without a room'}
              {rooms.length > 1 ? <span className='tabular-nums'>{formatTotal(roomEntries)}</span> : null}
            </h4>
          ) : null}
          <ul className='divide-y'>
            {roomEntries.map((entry) => (
              <li key={entry.id}>
                <MonthEntry entry={entry} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function formatTotal(entries: Consumption[]) {
  const total = entries.reduce((sum, entry) => sum + Number(entry.calculatedConsumption), 0);
  return `${total.toLocaleString()} ${entries[0].resource.unit}`;
}

interface MonthEntryProps {
  entry: Consumption;
}

function MonthEntry({ entry }: MonthEntryProps) {
  const { calculatedMeterReading, meter, name, resource } = entry;
  const date = formatEntryDate(entry.date);
  const details = [
    // Entries without an own name carry the one of their resource.
    meter.name && name !== resource.name ? name : null,
    date,
    calculatedMeterReading == null
      ? null
      : `Meter reading ${Number(calculatedMeterReading).toLocaleString()} ${resource.unit}`,
  ];

  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2 py-2'>
      <div className='min-w-0 flex-1 basis-48'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='font-medium'>{meter.name ?? name}</span>
          {entry.startsNewMeterSegment ? (
            <Badge className='border-0' variant='secondary'>
              <RefreshCcw className='size-3' /> Meter reset
            </Badge>
          ) : null}
          {entry.valueType === ValueTypes.ABSOLUTE ? null : <Badge variant='outline'>Entered as consumption</Badge>}
        </div>
        <p className='text-muted-foreground text-xs'>{details.filter(Boolean).join(' · ')}</p>
        {entry.description ? <p className='text-sm wrap-anywhere'>{entry.description}</p> : null}
      </div>
      <span className='tabular-nums'>
        {Number(entry.calculatedConsumption).toLocaleString()} {resource.unit}
      </span>
      <MonthEntryActions entry={entry} label={`${meter.name ?? name}, ${date}`} />
    </div>
  );
}
