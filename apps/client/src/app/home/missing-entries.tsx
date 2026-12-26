import * as dashboardOptions from '@kijk/api/dashboard/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { formatMonthYear, getMonthFromIndex } from '@/shared/utils/months';

interface Props {
  spaceId: string;
}

/** One-line hint at the resources without an entry for the last month, for members who can add them. */
export function MissingEntries({ spaceId }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const { data } = useQuery({ ...dashboardOptions.missingEntriesQueryOptions(spaceId), enabled: canRecord });
  // The hint is optional, so it has no loading or error state.
  if (!canRecord || !data || data.meters.length === 0) {
    return null;
  }

  const month = Number(data.month);
  const year = Number(data.year);
  // A resource can have several meters.
  const names = [...new Set(data.meters.map(({ resourceName }) => resourceName))];

  return (
    <section
      aria-label='Missing entries'
      className='flex items-center justify-between gap-4 rounded-lg border py-2 pr-2 pl-4 text-sm'
    >
      <p className='min-w-0'>
        <span className='font-medium'>{formatMonthYear(year, month)} is missing: </span>
        <span className='text-muted-foreground'>{names.join(', ')}</span>
      </p>
      <Button
        aria-label='Add missing entries'
        nativeButton={false}
        render={
          <Link
            params={{ spaceId }}
            search={{ meter: data.meters[0].id, month: getMonthFromIndex(month - 1), year }}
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
