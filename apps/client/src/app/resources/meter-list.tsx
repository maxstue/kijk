import * as metersOptions from '@kijk/api/meters/options';
import { Badge } from '@kijk/ui/components/badge';
import { Button } from '@kijk/ui/components/button';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArchiveIcon, ArchiveRestoreIcon, EditIcon } from 'lucide-react';
import { useState } from 'react';

import { MeterUpdateForm } from '@/app/resources/meter-update-form';
import { LoadingError } from '@/shared/components/loading-error';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter } from '@/shared/types/domain';
import { showErrorToast } from '@/shared/utils/error-toast';
import { getMeterLabel } from '@/shared/utils/meters';

interface Props {
  resourceId: string;
}

/** Meters of a resource, grouped by room. */
export function MeterList({ resourceId }: Props) {
  const { data, isError, refetch } = useQuery(metersOptions.listQueryOptions(useSpaceId()));
  if (!data) {
    return isError ? (
      <LoadingError message='The meters could not be loaded.' onRetry={() => void refetch()} />
    ) : (
      <Loader className='size-6' />
    );
  }

  const meters = data.filter((meter) => meter.resourceId === resourceId);
  if (meters.length === 0) {
    return (
      <p className='text-muted-foreground rounded-md border border-dashed p-4 text-center'>
        No meters yet. If you only have one, just record your first reading.
      </p>
    );
  }

  const rooms = Map.groupBy(meters, (meter) => meter.room);

  return (
    <div className='space-y-4'>
      {[...rooms].map(([room, roomMeters]) => (
        <section key={room} aria-label={room ?? 'Without a room'} className='space-y-2'>
          {/* The heading only helps when there are rooms to tell apart. */}
          {room || rooms.size > 1 ? (
            <h3 className='text-muted-foreground text-xs font-medium'>{room ?? 'Without a room'}</h3>
          ) : null}
          <ul className='divide-y rounded-md border'>
            {roomMeters.map((meter) => (
              <li key={meter.id} className='px-3 py-2'>
                <MeterRow meter={meter} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

interface MeterRowProps {
  meter: Meter;
}

function MeterRow({ meter }: MeterRowProps) {
  const spaceId = useSpaceId();
  const [isEditing, setIsEditing] = useState(false);
  const { isPending, mutate } = useMutation(metersOptions.updateMutationOptions(spaceId));
  const { id, name, room, isArchived } = meter;
  const label = getMeterLabel(meter);
  const archiveLabel = isArchived ? 'Restore' : 'Archive';

  if (isEditing) {
    return <MeterUpdateForm meter={meter} onClose={() => setIsEditing(false)} />;
  }

  const toggleArchived = () =>
    mutate({ id, meter: { name, room, isArchived: !isArchived } }, { onError: showErrorToast });

  return (
    <div className='flex items-center gap-2'>
      <span className={isArchived ? 'text-muted-foreground truncate' : 'truncate font-medium'}>
        {name ?? 'Unnamed meter'}
      </span>
      {isArchived ? <Badge variant='secondary'>Archived</Badge> : null}
      <div className='text-muted-foreground ml-auto flex gap-1'>
        <Button
          aria-label={`Edit ${label}`}
          size='icon-sm'
          title='Edit'
          variant='ghost'
          onClick={() => setIsEditing(true)}
        >
          <EditIcon />
        </Button>
        <Button
          aria-label={`${archiveLabel} ${label}`}
          disabled={isPending}
          size='icon-sm'
          title={archiveLabel}
          variant='ghost'
          onClick={toggleArchived}
        >
          {isArchived ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
        </Button>
      </div>
    </div>
  );
}
