import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import type { ComponentProps } from 'react';

import { ReadingsForm } from '@/app/consumptions/readings/form';
import type { Consumption } from '@/shared/types/domain';

interface Props extends Pick<ComponentProps<typeof DialogContent>, 'finalFocus'> {
  initialDate: Date;
  /** Meter whose value has the focus at first; the first one by default. */
  meterId?: string;
  open: boolean;
  resource: Consumption['resource'];
  onOpenChange: (open: boolean) => void;
}

/** Dialog to record all meters of one resource; open it with a `ReadingsButton`, which loads the data of the form. */
export function ReadingsDialog({ finalFocus, initialDate, meterId, onOpenChange, open, resource }: Props) {
  return (
    // A click next to the dialog must not discard the entered values.
    <Dialog disablePointerDismissal open={open} onOpenChange={onOpenChange}>
      <DialogContent finalFocus={finalFocus}>
        <DialogHeader>
          <DialogTitle>Add {resource.name} consumption</DialogTitle>
          <DialogDescription>Enter a meter reading, or an amount through the options of a meter.</DialogDescription>
        </DialogHeader>
        <ReadingsForm
          // The form reads its resource and date only once.
          key={`${resource.id}-${initialDate.toDateString()}`}
          autoFocus
          initialDate={initialDate}
          meterId={meterId}
          resourceId={resource.id}
          onSaved={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
