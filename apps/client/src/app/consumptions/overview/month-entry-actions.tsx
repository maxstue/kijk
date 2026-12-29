import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { AlertDialog } from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { useMutation } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { ConsumptionExportMenuItem } from '@/app/consumptions/export-menu-item';
import { getEntryMonth } from '@/app/consumptions/helpers';
import { DeleteConfirmation } from '@/shared/components/delete-confirmation';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';
import { showErrorToast } from '@/shared/utils/error-toast';
import { getMonthFromIndex } from '@/shared/utils/months';

interface Props {
  entry: Consumption;
  /** Describes the entry to screen readers and in the confirmation, e.g. "Kitchen, Nov 30, 2026". */
  label: string;
}

/** Menu of an entry: edit, export and delete. */
export function MonthEntryActions({ entry, label }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const { isPending, mutate } = useMutation(consumptionsOptions.deleteMutationOptions(spaceId));
  const restriction = canRecord ? undefined : 'Your role in this space does not allow changing consumptions';

  function handleDelete() {
    mutate(
      { id: entry.id, month: getMonthFromIndex(getEntryMonth(entry) - 1), year: Number(entry.date.slice(0, 4)) },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Entry deleted');
          setIsDeleteOpen(false);
        },
      },
    );
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Actions for ${label}`}
              className='text-muted-foreground'
              size='icon-sm'
              title='Actions'
              variant='ghost'
            />
          }
        >
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end' className='w-44'>
          <DropdownMenuItem
            disabled={!canRecord}
            title={restriction}
            render={
              <Link
                params={{ consumptionId: entry.id, spaceId }}
                search={(previous) => previous}
                from='/$spaceId/consumptions'
                to='/$spaceId/consumptions/$consumptionId'
              />
            }
          >
            <Pencil /> Edit
          </DropdownMenuItem>
          <ConsumptionExportMenuItem target={{ consumptionId: entry.id }}>Export as CSV</ConsumptionExportMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!canRecord}
            title={restriction}
            variant='destructive'
            onClick={() => setIsDeleteOpen(true)}
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DeleteConfirmation
          description='This action cannot be undone.'
          isPending={isPending}
          title={`Delete ${label}?`}
          onConfirm={handleDelete}
        />
      </AlertDialog>
    </>
  );
}
