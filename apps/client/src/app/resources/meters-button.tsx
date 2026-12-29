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
import { GaugeIcon, PlusIcon } from 'lucide-react';

import { MeterCreateForm } from '@/app/resources/meter-create-form';
import { MeterList } from '@/app/resources/meter-list';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Resource } from '@/shared/types/domain';

interface Props {
  canManage: boolean;
  resource: Resource;
}

function getLabel(activeCount: number | undefined, canAdd: boolean) {
  if (activeCount === undefined) {
    return 'Meters';
  }
  if (canAdd) {
    return 'Add meter';
  }
  return activeCount === 1 ? '1 meter' : `${activeCount} meters`;
}

/** Number of active meters of a resource; opens the dialog to add, rename and archive them. */
export function ResourceMetersButton({ canManage, resource }: Props) {
  const spaceId = useSpaceId();
  const { data } = useQuery(metersOptions.listQueryOptions(spaceId));
  const meters = data?.filter((meter) => meter.resourceId === resource.id);
  const activeCount = meters?.filter((meter) => !meter.isArchived).length;
  const canAdd = canManage && activeCount === 0;
  const label = getLabel(activeCount, canAdd);

  return (
    <Dialog>
      <DialogTrigger
        disabled={!canManage || !meters}
        render={
          <Button
            aria-label={`${label}, ${resource.name}`}
            size='sm'
            title={canManage ? 'Manage meters' : 'Your role in this space does not allow managing meters'}
            variant='outline'
          />
        }
      >
        {canAdd ? <PlusIcon /> : <GaugeIcon />}
        {label}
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
          <MeterCreateForm resourceId={resource.id} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
