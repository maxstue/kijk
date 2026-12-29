import { zodResolver } from '@hookform/resolvers/zod';
import { queryKeys } from '@kijk/api/query-keys';
import * as transactionsOptions from '@kijk/api/transactions/options';
import type { Transaction } from '@kijk/api/transactions/types';
import { Button } from '@kijk/ui/components/button';
import { useIsMutating, useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { DeleteTransactionDialog } from '@/app/transactions/delete-dialog';
import {
  AccountField,
  AmountField,
  BookingDateField,
  CategoryField,
  CounterpartyField,
  DirectionField,
  PendingField,
  PurposeField,
  TransferField,
} from '@/app/transactions/form-fields';
import { toFormValues, toUpdateRequest } from '@/app/transactions/helpers';
import type { UpdateTransactionValues } from '@/app/transactions/schemas';
import { updateTransactionSchema } from '@/app/transactions/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
  transaction: Transaction;
}

/** Form to change or delete a transaction; it belongs into a dialog. */
export function TransactionUpdateForm({ onClose, transaction }: Props) {
  const spaceId = useSpaceId();
  const { mutate } = useMutation(transactionsOptions.updateMutationOptions(spaceId));
  // Includes deleting, so a transaction is never saved and deleted at the same time.
  const isPending = useIsMutating({ mutationKey: queryKeys.transactions.mutations(spaceId) }) > 0;
  const form = useForm<UpdateTransactionValues>({
    defaultValues: toFormValues(transaction),
    resolver: zodResolver(updateTransactionSchema),
  });

  function onSubmit(values: UpdateTransactionValues) {
    mutate(
      { id: transaction.id, transaction: toUpdateRequest(values) },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Transaction updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <DirectionField />
        <div className='grid gap-4 sm:grid-cols-2'>
          <AmountField />
          <BookingDateField />
        </div>
        <CounterpartyField />
        <PurposeField />
        <div className='grid gap-4 sm:grid-cols-2'>
          <CategoryField />
          <AccountField />
        </div>
        <PendingField />
        <TransferField />
        <SubmitButton
          className='mt-2'
          disabled={!form.formState.isDirty}
          isPending={isPending}
          label='Update transaction'
        />
      </form>
      <DeleteTransactionDialog transaction={transaction}>
        <Button disabled={isPending} variant='destructive'>
          Delete transaction
        </Button>
      </DeleteTransactionDialog>
    </Form>
  );
}
