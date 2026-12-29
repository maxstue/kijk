import * as costsOptions from '@kijk/api/costs/options';
import type { Cost } from '@kijk/api/costs/types';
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
import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { CostDialog } from '@/app/consumptions/costs/dialog';
import { CostUpdateForm } from '@/app/consumptions/costs/update-form';
import { DeleteConfirmation } from '@/shared/components/delete-confirmation';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { formatCostUnitPrice, formatPeriod } from '@/shared/utils/costs';
import { showErrorToast } from '@/shared/utils/error-toast';
import { formatStringToCurrency } from '@/shared/utils/format';

interface Props {
  cost: Cost;
  title: string;
}

/** A cost with its period, average price and actions. */
export function CostEntry({ cost, title }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);

  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-2 py-2 text-sm'>
      <div className='min-w-0 flex-1 basis-48'>
        <p className='font-medium'>{title}</p>
        <p className='text-muted-foreground text-xs break-words'>
          {[formatPeriod(cost), cost.note].filter(Boolean).join(' · ')}
        </p>
      </div>
      <p className='text-right tabular-nums'>
        {formatStringToCurrency(cost.amount)}
        <span className='text-muted-foreground block text-xs'>
          {cost.consumption === null ? 'Consumption incomplete' : formatCostUnitPrice(cost)}
        </span>
      </p>
      {canRecord ? <CostActions cost={cost} /> : null}
    </div>
  );
}

interface CostActionsProps {
  cost: Cost;
}

function CostActions({ cost }: CostActionsProps) {
  const spaceId = useSpaceId();
  const [dialog, setDialog] = useState<'edit' | 'delete'>();
  const { isPending, mutate } = useMutation(costsOptions.deleteMutationOptions(spaceId));
  const label = `${cost.resource.name}, ${formatPeriod(cost)}`;
  const close = () => setDialog(undefined);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              aria-label={`Actions for the cost of ${label}`}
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
          <DropdownMenuItem onClick={() => setDialog('edit')}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant='destructive' onClick={() => setDialog('delete')}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CostDialog open={dialog === 'edit'} title='Edit cost' onClose={close}>
        <CostUpdateForm cost={cost} onClose={close} />
      </CostDialog>
      <AlertDialog open={dialog === 'delete'} onOpenChange={close}>
        <DeleteConfirmation
          description='The recorded consumption is kept.'
          isPending={isPending}
          title={`Delete the cost of ${label}?`}
          onConfirm={() =>
            mutate(cost.id, {
              onError: showErrorToast,
              onSuccess: () => {
                toast.success('Cost deleted');
                close();
              },
            })
          }
        />
      </AlertDialog>
    </>
  );
}
