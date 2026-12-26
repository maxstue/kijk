import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { formatMonthYear, getMonthFromIndex, shiftMonth } from '@/shared/utils/months';

import { findMissingMeters } from './helpers';

interface Props {
  spaceId: string;
}

/** One-line hint at the resources without an entry for the last month, for members who can add them. */
export function MissingEntries({ spaceId }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  // The latest entry of a meter can be from any year. The linked form needs the same data.
  const { data: consumptions, isPlaceholderData } = useQuery({
    ...consumptionsOptions.listQueryOptions(spaceId),
    enabled: canRecord,
  });
  const { data: meters } = useQuery({ ...metersOptions.listQueryOptions(spaceId), enabled: canRecord });
  const [today] = useState(() => new Date());
  // The placeholder holds the entries of the previous space. The hint is optional, so it has no loading or error state.
  if (!canRecord || !consumptions || !meters || isPlaceholderData) {
    return null;
  }

  const missing = findMissingMeters(consumptions, meters, today);
  if (missing.length === 0) {
    return null;
  }

  const missingIds = new Set(missing.map((meter) => meter.id));
  const names = new Set(
    consumptions.filter(({ meter }) => missingIds.has(meter.id)).map(({ resource }) => resource.name),
  );
  // An entry contains the consumption since the one before it, so one for the last month also covers older gaps.
  const { month, year } = shiftMonth(today.getFullYear(), today.getMonth() + 1, -1);

  return (
    <section
      aria-label='Missing entries'
      className='flex items-center justify-between gap-4 rounded-lg border py-2 pr-2 pl-4 text-sm'
    >
      <p className='min-w-0'>
        <span className='font-medium'>{formatMonthYear(year, month)} is missing: </span>
        <span className='text-muted-foreground'>{[...names].toSorted().join(', ')}</span>
      </p>
      <Button
        aria-label='Add missing entries'
        nativeButton={false}
        render={
          <Link
            params={{ spaceId }}
            search={{ meter: missing[0].id, month: getMonthFromIndex(month - 1), year }}
            to='/$spaceId/consumptions/readings'
          />
        }
        size='sm'
        variant='outline'
      >
        <PlusIcon /> Add
      </Button>
    </section>
  );
}
