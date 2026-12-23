import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { MoreHorizontal, Plus, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { ConsumptionCreateForm } from '@/app/consumptions/create-form';
import { ConsumptionImportDialog } from '@/app/consumptions/import-dialog';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  /** Additional menu items, e.g. the export of the shown month. */
  children?: ReactNode;
  consumptions: Consumption[];
}

/** Menu with the less frequent actions of the consumptions page and the dialogs they open. */
export function ConsumptionMoreActions({ children, consumptions }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [openDialog, setOpenDialog] = useState<'create' | 'import'>();
  const recordProps = {
    disabled: !canRecord,
    title: canRecord ? undefined : 'Your role in this space does not allow recording consumptions',
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button aria-label='More actions' title='More actions' size='icon' variant='outline' />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-52'>
          <DropdownMenuItem {...recordProps} onClick={() => setOpenDialog('create')}>
            <Plus /> Add consumption
          </DropdownMenuItem>
          <DropdownMenuItem {...recordProps} onClick={() => setOpenDialog('import')}>
            <Upload /> Import CSV
          </DropdownMenuItem>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={openDialog === 'create'} onOpenChange={() => setOpenDialog(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Consumption</DialogTitle>
            <DialogDescription>Add a new consumption.</DialogDescription>
          </DialogHeader>
          <ConsumptionCreateForm consumptions={consumptions} onClose={() => setOpenDialog(undefined)} />
        </DialogContent>
      </Dialog>
      <ConsumptionImportDialog open={openDialog === 'import'} onClose={() => setOpenDialog(undefined)} />
    </>
  );
}
