import { zodResolver } from '@hookform/resolvers/zod';
import * as accountsOptions from '@kijk/api/accounts/options';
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
  /** Whether the member may create shared accounts (finances:configure). */
  canShare: boolean;
  onClose: () => void;
  /** Whether to offer the visibility choice; a personal space has only private data. */
  showVisibility: boolean;
}

/** Form to add an account; it belongs into a dialog. */
export function AccountCreateForm({ canShare, onClose, showVisibility }: Props) {
  const { isPending, mutate } = useMutation(accountsOptions.createMutationOptions(useSpaceId()));
  const form = useForm<AccountFormValues>({
    defaultValues: { ibanLast4: '', name: '', visibility: canShare ? 'Shared' : 'Private' },
    resolver: zodResolver(accountSchema),
  });

  function onSubmit({ ibanLast4, name, visibility }: AccountFormValues) {
    mutate(
      { ibanLast4: ibanLast4 || null, name, visibility },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Account created');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        <IbanField />
        {showVisibility && <VisibilityField canShare={canShare} />}
        <SubmitButton isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
