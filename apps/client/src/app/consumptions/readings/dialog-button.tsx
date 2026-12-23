import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useQueryClient } from '@tanstack/react-query';
import { PlusIcon } from 'lucide-react';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';

import { ReadingsForm } from '@/app/consumptions/readings/form';
import { loadReadingsForm } from '@/app/consumptions/readings/options';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  initialDate: Date;
  resource: Consumption['resource'];
}

/** Opens a dialog to record all meters of one resource; hidden from members who cannot record consumptions. */
export function ReadingsDialogButton({ initialDate, resource }: Props) {
  const spaceId = useSpaceId();
  const queryClient = useQueryClient();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const [open, setOpen] = useState(false);
  const [isLoading, startLoading] = useTransition();
  if (!canRecord) {
    return null;
  }

  const label = `Add ${resource.name} consumption`;

  function handleOpen() {
    startLoading(async () => {
      try {
        await loadReadingsForm(queryClient, spaceId);
        setOpen(true);
      } catch (error) {
        toast.error('The form could not be loaded', {
          description: error instanceof Error ? error.message : undefined,
        });
      }
    });
  }

  return (
    <>
      <Button
        aria-label={label}
        className='text-muted-foreground'
        disabled={isLoading}
        size='icon-sm'
        title={label}
        variant='ghost'
        onClick={handleOpen}
      >
        {isLoading ? <SpinnerIcon className='animate-spin' /> : <PlusIcon />}
      </Button>
      {/* A click next to the dialog must not discard the entered values. */}
      <Dialog disablePointerDismissal open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>Enter a meter reading, or an amount through the options of a meter.</DialogDescription>
          </DialogHeader>
          <ReadingsForm initialDate={initialDate} resourceId={resource.id} onSaved={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}
