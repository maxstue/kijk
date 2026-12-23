import * as metersOptions from '@kijk/api/meters/options';
import { Badge } from '@kijk/ui/components/badge';
import { Button } from '@kijk/ui/components/button';
import { DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

import { MeterForm } from '@/app/resources/meter-form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter, Resource } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

const showError = (error: Error) => toast.error(error.name, { description: error.message });

interface Props {
  resource: Resource;
}

/** Dialog content to add, rename and archive the meters of a resource. */
export function ResourceMetersContent({ resource }: Props) {
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Meters for {resource.name}</DialogTitle>
        <DialogDescription>
          Add a meter for every place you read separately. Their consumption still counts towards {resource.name}.
        </DialogDescription>
      </DialogHeader>
      <MeterList resource={resource} />
    </DialogContent>
  );
}

function MeterList({ resource }: Props) {
  const spaceId = useSpaceId();
  const { data } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const { isPending, mutate } = useMutation(metersOptions.createMutationOptions(spaceId));
  const meters = data.filter((meter) => meter.resourceId === resource.id);

  return (
    <div className='space-y-6'>
      {meters.length > 0 ? (
        <ul className='divide-y rounded-md border'>
          {meters.map((meter) => (
            <li key={meter.id} className='p-3'>
              <MeterRow meter={meter} />
            </li>
          ))}
        </ul>
      ) : (
        <p className='text-muted-foreground'>No meters yet. With a single meter you can simply start recording.</p>
      )}
      <section aria-labelledby='add-meter-heading' className='space-y-3'>
        <h3 id='add-meter-heading' className='font-medium'>
          Add meter
        </h3>
        <MeterForm
          defaultValues={{ name: '', room: '' }}
          isPending={isPending}
          submitLabel='Add meter'
          onSubmit={(values, reset) =>
            mutate(
              { ...values, resourceId: resource.id },
              {
                onError: showError,
                onSuccess() {
                  toast.success('Meter added');
                  reset();
                },
              },
            )
          }
        />
      </section>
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

  if (isEditing) {
    return (
      <MeterForm
        defaultValues={{ name: name ?? '', room: room ?? '' }}
        isPending={isPending}
        submitLabel='Save'
        onSubmit={(values) =>
          mutate(
            { id, meter: { ...values, isArchived } },
            {
              onError: showError,
              onSuccess() {
                toast.success('Meter updated');
                setIsEditing(false);
              },
            },
          )
        }
      >
        <Button type='button' variant='ghost' onClick={() => setIsEditing(false)}>
          Cancel
        </Button>
      </MeterForm>
    );
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-2'>
      <div className='flex min-w-0 items-center gap-2'>
        <span className={isArchived ? 'text-muted-foreground truncate' : 'truncate font-medium'}>{label}</span>
        {isArchived ? <Badge variant='secondary'>Archived</Badge> : null}
      </div>
      <div className='flex gap-1'>
        <Button aria-label={`Edit ${label}`} size='sm' variant='ghost' onClick={() => setIsEditing(true)}>
          Edit
        </Button>
        <Button
          aria-label={`${isArchived ? 'Restore' : 'Archive'} ${label}`}
          disabled={isPending}
          size='sm'
          variant='ghost'
          onClick={() => mutate({ id, meter: { name, room, isArchived: !isArchived } }, { onError: showError })}
        >
          {isArchived ? 'Restore' : 'Archive'}
        </Button>
      </div>
    </div>
  );
}
