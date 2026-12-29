import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Plus } from 'lucide-react';
import { useState } from 'react';

import type { CostDefaults } from '@/app/consumptions/costs/create-form';
import { CostCreateForm } from '@/app/consumptions/costs/create-form';
import { CostDialog } from '@/app/consumptions/costs/dialog';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';

interface Props {
  defaults: CostDefaults;
}

/** Opens the dialog for a new cost; hidden from members who cannot record consumptions. */
export function CostAddButton({ defaults }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [open, setOpen] = useState(false);
  if (!canRecord) {
    return null;
  }

  return (
    <>
      <Button size='sm' variant='outline' onClick={() => setOpen(true)}>
        <Plus /> Add cost
      </Button>
      <CostDialog open={open} title='Add cost' onClose={() => setOpen(false)}>
        <CostCreateForm defaults={defaults} onClose={() => setOpen(false)} />
      </CostDialog>
    </>
  );
}
