import * as spacesOptions from '@kijk/api/spaces/options';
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
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';

import { useSpaceSettings } from './context';

/**
 * Leaves the shared space after a confirmation that names the private data deleted with the membership. The app then
 * opens another space; everyone keeps at least their personal space.
 */
export function LeaveSpace() {
  const { space } = useSpaceSettings();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { isPending, mutate } = useMutation(spacesOptions.leaveMutationOptions());

  function leave() {
    mutate(space.id, {
      onError: (error) => toast.error(error.message),
      onSuccess: () => {
        void (async () => {
          setOpen(false);
          toast.success(`You left ${space.name}`);
          await navigate({ replace: true, to: '/' });
        })().catch((error: unknown) =>
          toast.error(error instanceof Error ? error.message : 'Could not open the next page'),
        );
      },
    });
  }

  return (
    <section className='border-destructive/50 space-y-4 rounded-lg border p-5'>
      <div className='space-y-1'>
        <h3 className='text-destructive font-medium'>Leave space</h3>
        <p className='text-muted-foreground text-sm'>
          Stop sharing {space.name}. Your private data in it is deleted; shared data stays for the other members.
        </p>
      </div>
      <AlertDialog open={open} onOpenChange={(next) => !isPending && setOpen(next)}>
        <AlertDialogTrigger render={<Button variant='destructive' />}>Leave space</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave {space.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Your private accounts in this space are deleted with all their transactions and imports, as are your
              private budgets and rules. A data export you created is deleted too. Shared data you added stays in the
              space for the other members. You can only return with a new invitation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <Button disabled={isPending} variant='destructive' onClick={leave}>
              {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : 'Leave space'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
