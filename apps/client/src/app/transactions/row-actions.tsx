import type { Transaction } from '@kijk/api/transactions/types';
import { Button } from '@kijk/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactElement } from 'react';

import { DeleteTransactionDialog } from '@/app/transactions/delete-dialog';
import { TransactionUpdateForm } from '@/app/transactions/update-form';

interface EditTransactionDialogProps {
  /** The button that opens the dialog. */
  children: ReactElement;
  transaction: Transaction;
}

/** Edits or deletes a transaction. */
export function EditTransactionDialog({ children, transaction }: EditTransactionDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={children} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit transaction</DialogTitle>
          <DialogDescription>Changing the category marks it as set by hand.</DialogDescription>
        </DialogHeader>
        <TransactionUpdateForm transaction={transaction} onClose={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface ActionButtonProps {
  disabled: boolean;
  transaction: Transaction;
}

export function EditButton({ disabled, transaction }: ActionButtonProps) {
  return (
    <EditTransactionDialog transaction={transaction}>
      <Button
        aria-label='Edit transaction'
        className='text-muted-foreground'
        disabled={disabled}
        size='icon-sm'
        variant='ghost'
      >
        <Pencil />
      </Button>
    </EditTransactionDialog>
  );
}

export function DeleteButton({ disabled, transaction }: ActionButtonProps) {
  return (
    <DeleteTransactionDialog transaction={transaction}>
      <Button
        aria-label='Delete transaction'
        className='text-muted-foreground hover:bg-destructive/10 hover:text-destructive focus-visible:text-destructive dark:hover:bg-destructive/20'
        disabled={disabled}
        size='icon-sm'
        variant='ghost'
      >
        <Trash2 />
      </Button>
    </DeleteTransactionDialog>
  );
}
