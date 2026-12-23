import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { useMutation } from '@tanstack/react-query';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { getMonthFromDate } from '@/shared/utils/months';

interface Props {
  date: string;
  id: string;
}

/** Deletes a consumption after confirmation. */
export function ConsumptionDeleteButton({ id, date }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [showModal, setShowModal] = useState(false);
  const { mutate } = useMutation(consumptionsOptions.deleteMutationOptions(spaceId));

  const handleDelete = () => {
    if (!canRecord) {
      return;
    }
    const consumptionDate = new Date(date);
    const month = getMonthFromDate(consumptionDate);
    const year = consumptionDate.getFullYear();
    mutate(
      { id, month, year },
      {
        onError(error) {
          toast.error(error.name, { description: error.message });
        },
        onSuccess() {
          toast.success('Successfully updated');
          setShowModal(false);
        },
      },
    );
  };

  return (
    <AlertDialog open={showModal} onOpenChange={setShowModal}>
      <AlertDialogTrigger
        render={
          <Button
            aria-label='Delete consumption'
            disabled={!canRecord}
            title={canRecord ? undefined : 'Your role in this space does not allow deleting consumptions'}
            size='icon'
            variant='destructive'
          />
        }
      >
        <Trash2Icon className='size-4' />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. This will permanently delete this consumption from our servers.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={!canRecord} variant='destructive' onClick={handleDelete}>
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
