import { zodResolver } from '@hookform/resolvers/zod';
import * as accountsOptions from '@kijk/api/accounts/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { IbanField, NameField, VisibilityField } from '@/app/accounts/form-fields';
import type { CreateAccountValues } from '@/app/accounts/schemas';
import { createAccountSchema } from '@/app/accounts/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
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
  const form = useForm<CreateAccountValues>({
    defaultValues: { ibanLast4: '', name: '', visibility: canShare ? 'Shared' : 'Private' },
    resolver: zodResolver(createAccountSchema),
  });

  function onSubmit({ ibanLast4, name, visibility }: CreateAccountValues) {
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
        <SubmitButton className='mt-6' isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
