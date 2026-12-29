import { queryKeys } from '@kijk/api/query-keys';
import * as transactionsOptions from '@kijk/api/transactions/options';
import type { Transaction } from '@kijk/api/transactions/types';
import { AlertDialog, AlertDialogTrigger } from '@kijk/ui/components/alert-dialog';
import { useIsMutating, useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import type { ReactElement } from 'react';
import { toast } from 'sonner';

import { DeleteConfirmation } from '@/shared/components/delete-confirmation';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';
import { formatStringToCurrency } from '@/shared/utils/format';

interface Props {
  /** The button that opens the dialog. */
  children: ReactElement;
  transaction: Transaction;
}

/** Deletes a transaction after a confirmation. */
export function DeleteTransactionDialog({ children, transaction }: Props) {
  const spaceId = useSpaceId();
  const [open, setOpen] = useState(false);
  const { mutate } = useMutation(transactionsOptions.deleteMutationOptions(spaceId));
  // Includes saving, so a transaction is never saved and deleted at the same time.
  const isChanging = useIsMutating({ mutationKey: queryKeys.transactions.mutations(spaceId) }) > 0;

  function onDelete() {
    mutate(transaction.id, {
      onError: showErrorToast,
      onSuccess: () => {
        toast.success('Transaction deleted');
        setOpen(false);
      },
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={children} />
      <DeleteConfirmation
        description={
          <>
            {formatStringToCurrency(transaction.amount)}{' '}
            {transaction.counterparty ? `at ${transaction.counterparty}` : ''} will be removed from your budgets.
          </>
        }
        isPending={isChanging}
        title='Delete transaction?'
        onConfirm={onDelete}
      />
    </AlertDialog>
  );
}
