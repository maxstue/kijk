import type { Cost } from '@kijk/api/costs/types';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@kijk/ui/components/dialog';
import { Suspense } from 'react';

import type { CostDefaults } from '@/app/consumptions/costs/form';
import { CostForm } from '@/app/consumptions/costs/form';
import { Loader } from '@/shared/components/ui/loaders/loader';

interface Props {
  /** The cost to edit; a new one is added without it. */
  cost?: Cost;
  defaults: CostDefaults;
  onClose: () => void;
  open: boolean;
}

/** Dialog to add or edit a cost. */
export function CostDialog({ cost, defaults, onClose, open }: Props) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{cost ? 'Edit cost' : 'Add cost'}</DialogTitle>
          <DialogDescription>Enter the total of the bill and the months it covers.</DialogDescription>
        </DialogHeader>
        <Suspense fallback={<Loader className='size-6' />}>
          <CostForm cost={cost} defaults={defaults} onClose={onClose} />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
