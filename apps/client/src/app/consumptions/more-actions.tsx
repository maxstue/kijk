import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { MoreHorizontal, Upload } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';

import { ConsumptionImportDialog } from '@/app/consumptions/import-dialog';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';

interface Props {
  /** Additional menu items, e.g. the export of the shown month. */
  children?: ReactNode;
}

/** Menu with the less frequent actions of the consumptions page. */
export function ConsumptionMoreActions({ children }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [isImportOpen, setIsImportOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button aria-label='More actions' title='More actions' size='icon' variant='outline' />}
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-52'>
          <DropdownMenuItem
            disabled={!canRecord}
            title={canRecord ? undefined : 'Your role in this space does not allow recording consumptions'}
            onClick={() => setIsImportOpen(true)}
          >
            <Upload /> Import CSV
          </DropdownMenuItem>
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
      <ConsumptionImportDialog open={isImportOpen} onClose={() => setIsImportOpen(false)} />
    </>
  );
}
