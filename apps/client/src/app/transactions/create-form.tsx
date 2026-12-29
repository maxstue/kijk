import { zodResolver } from '@hookform/resolvers/zod';
import * as transactionsOptions from '@kijk/api/transactions/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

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
import { getCreateDefaultValues, toCreateRequest } from '@/app/transactions/helpers';
import type { CreateTransactionValues } from '@/app/transactions/schemas';
import { createTransactionSchema } from '@/app/transactions/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
}

/** Form to record a transaction; it belongs into a dialog. */
export function TransactionCreateForm({ onClose }: Props) {
  const { isPending, mutate } = useMutation(transactionsOptions.recordMutationOptions(useSpaceId()));
  const form = useForm<CreateTransactionValues>({
    defaultValues: getCreateDefaultValues(),
    resolver: zodResolver(createTransactionSchema),
  });

  function onSubmit(values: CreateTransactionValues) {
    mutate(toCreateRequest(values), {
      onError: showErrorToast,
      onSuccess: () => {
        toast.success('Transaction recorded');
        onClose();
      },
    });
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
        <SubmitButton className='mt-2' isPending={isPending} label='Record transaction' />
      </form>
    </Form>
  );
}
