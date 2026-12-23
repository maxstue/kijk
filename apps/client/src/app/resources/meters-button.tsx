import * as metersOptions from '@kijk/api/meters/options';
import { Button } from '@kijk/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { useQuery } from '@tanstack/react-query';
import { GaugeIcon } from 'lucide-react';

import { MeterForm } from '@/app/resources/meter-form';
import { MeterList } from '@/app/resources/meter-list';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Resource } from '@/shared/types/domain';

interface Props {
  canManage: boolean;
  resource: Resource;
}

/** Number of active meters of a resource; opens the dialog to add, rename and archive them. */
export function ResourceMetersButton({ canManage, resource }: Props) {
  const spaceId = useSpaceId();
  const { data } = useQuery(metersOptions.listQueryOptions(spaceId));
  const meters = data?.filter((meter) => meter.resourceId === resource.id);

  return (
    <Dialog>
      <DialogTrigger
        disabled={!canManage || !meters}
        render={
          <Button
            aria-label={`Meters of ${resource.name}`}
            size='sm'
            title={canManage ? 'Manage meters' : 'Your role in this space does not allow managing meters'}
            variant='ghost'
          />
        }
      >
        <GaugeIcon className='text-muted-foreground' />
        <span className='tabular-nums'>{meters?.filter((meter) => !meter.isArchived).length ?? '–'}</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <ResourceIcon className='size-5' color={resource.color} name={resource.icon} />
            {resource.name} meters
          </DialogTitle>
          <DialogDescription>
            Read several meters separately, e.g. one per room. Together they add up to your {resource.name} consumption.
          </DialogDescription>
        </DialogHeader>
        {meters?.length ? (
          <MeterList meters={meters} />
        ) : (
          <p className='text-muted-foreground rounded-md border border-dashed p-4 text-center'>
            No meters yet. If you only have one, just record your first reading.
          </p>
        )}
        <div className='border-t pt-6'>
          <MeterForm resourceId={resource.id} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
