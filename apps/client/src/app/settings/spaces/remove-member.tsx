import * as spacesOptions from '@kijk/api/spaces/options';
import type { SpaceMember } from '@kijk/api/spaces/types';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@kijk/ui/components/alert-dialog';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';

interface Props {
  member: SpaceMember;
  spaceId: string;
  spaceName: string;
}

/** Removes another member from a shared space after a confirmation that names the data deleted with them. */
export function RemoveMember({ member, spaceId, spaceName }: Props) {
  const [open, setOpen] = useState(false);
  const { isPending, mutate } = useMutation(spacesOptions.removeMemberMutationOptions());

  function remove() {
    mutate(
      { spaceId, userId: member.userId },
      {
        onError: (error) => toast.error(error.message),
        onSuccess: () => {
          setOpen(false);
          toast.success(`Removed ${member.name} from ${spaceName}`);
        },
      },
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
      <AlertDialogTrigger render={<Button aria-label={`Remove ${member.name}`} size='sm' variant='outline' />}>
        Remove
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Remove {member.name} from {spaceName}?
          </AlertDialogTitle>
          <AlertDialogDescription>
            Their private accounts in this space are deleted with all their transactions and imports, as are their
            private budgets and rules. A data export they created is deleted too. Shared data they added stays in the
            space for everyone else. They can only return with a new invitation.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
          <Button disabled={isPending} variant='destructive' onClick={remove}>
            {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : 'Remove member'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
