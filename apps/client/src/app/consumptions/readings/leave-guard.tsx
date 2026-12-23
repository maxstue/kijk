import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@kijk/ui/components/alert-dialog';
import { useBlocker } from '@tanstack/react-router';

interface Props {
  enabled: boolean;
}

/** Asks before entered readings are lost by leaving, reloading or closing the page. */
export function LeaveGuard({ enabled }: Props) {
  const { proceed, reset, status } = useBlocker({
    enableBeforeUnload: enabled,
    shouldBlockFn: () => enabled,
    withResolver: true,
  });

  return (
    <AlertDialog open={status === 'blocked'} onOpenChange={(open) => !open && reset?.()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Discard the entered readings?</AlertDialogTitle>
          <AlertDialogDescription>They have not been saved yet.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep editing</AlertDialogCancel>
          <AlertDialogAction variant='destructive' onClick={proceed}>
            Discard
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
