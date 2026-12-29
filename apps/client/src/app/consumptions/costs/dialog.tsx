import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { Suspense } from 'react';
import type { PropsWithChildren } from 'react';

import { Loader } from '@/shared/components/ui/loaders/loader';

interface Props extends PropsWithChildren {
  onClose: () => void;
  open: boolean;
  title: string;
}

/** Dialog around the form of a cost. */
export function CostDialog({ children, onClose, open, title }: Props) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Enter the total of the bill and the months it covers.</DialogDescription>
        </DialogHeader>
        <Suspense fallback={<Loader className='size-6' />}>{children}</Suspense>
      </DialogContent>
    </Dialog>
  );
}
