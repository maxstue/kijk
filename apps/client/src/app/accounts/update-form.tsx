import { zodResolver } from '@hookform/resolvers/zod';
import * as accountsOptions from '@kijk/api/accounts/options';
import type { Account } from '@kijk/api/accounts/types';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { IbanField, NameField, SubmitButton, VisibilityField } from '@/app/accounts/form-fields';
import type { AccountFormValues } from '@/app/accounts/schemas';
import { accountSchema } from '@/app/accounts/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  account: Account;
  /** Whether the member may keep shared accounts (finances:configure). */
  canShare: boolean;
  onClose: () => void;
  /** Whether to offer the visibility choice; a personal space has only private data. */
  showVisibility: boolean;
}

/** Form to change an account; it belongs into a dialog. */
export function AccountUpdateForm({ account, canShare, onClose, showVisibility }: Props) {
  const { isPending, mutate } = useMutation(accountsOptions.updateMutationOptions(useSpaceId()));
  const form = useForm<AccountFormValues>({
    defaultValues: { ibanLast4: account.ibanLast4 ?? '', name: account.name, visibility: account.visibility },
    resolver: zodResolver(accountSchema),
  });

  function onSubmit({ ibanLast4, name, visibility }: AccountFormValues) {
    mutate(
      { data: { ibanLast4: ibanLast4 || null, name, visibility }, id: account.id },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Account updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        {account.kind !== 'Cash' && <IbanField />}
        {showVisibility && <VisibilityField canShare={canShare} />}
        <SubmitButton disabled={!form.formState.isDirty} isPending={isPending} label='Update' />
      </form>
    </Form>
  );
}
