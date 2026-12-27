import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { ReadingsButton } from '@/app/consumptions/readings/button';
import { ReadingsDialog } from '@/app/consumptions/readings/dialog';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  initialDate: Date;
  resource: Consumption['resource'];
}

/** Opens a dialog to record all meters of one resource; hidden from members who cannot record consumptions. */
export function ReadingsDialogButton({ initialDate, resource }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [open, setOpen] = useState(false);
  if (!canRecord) {
    return null;
  }

  const label = `Add ${resource.name} consumption`;

  return (
    <>
      <ReadingsButton
        aria-label={label}
        className='text-muted-foreground'
        date={initialDate}
        size='icon-sm'
        title={label}
        variant='ghost'
        onLoaded={() => setOpen(true)}
      >
        <PlusIcon />
      </ReadingsButton>
      <ReadingsDialog initialDate={initialDate} open={open} resource={resource} onOpenChange={setOpen} />
    </>
  );
}
