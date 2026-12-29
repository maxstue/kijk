import { zodResolver } from '@hookform/resolvers/zod';
import * as costsOptions from '@kijk/api/costs/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { AmountField, FormButtons, NoteField, PeriodFields, ResourceField } from '@/app/consumptions/costs/form-fields';
import type { CostFormValues } from '@/app/consumptions/costs/schemas';
import { costSchema } from '@/app/consumptions/costs/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

/** Values a new cost starts with. */
export interface CostDefaults extends Pick<CostFormValues, 'firstMonth' | 'lastMonth'> {
  resourceId?: string;
}

interface Props {
  defaults: CostDefaults;
  onClose: () => void;
}

/** Form to add the cost of a resource; it belongs into a dialog. */
export function CostCreateForm({ defaults, onClose }: Props) {
  const { isPending, mutate } = useMutation(costsOptions.createMutationOptions(useSpaceId()));
  const form = useForm<CostFormValues>({
    defaultValues: { amount: Number.NaN, note: '', resourceId: '', ...defaults },
    resolver: zodResolver(costSchema),
  });

  function onSubmit(values: CostFormValues) {
    mutate(values, {
      onError: showErrorToast,
      onSuccess: () => {
        toast.success('Cost saved');
        onClose();
      },
    });
  }

  return (
    <Form {...form}>
      <form className='space-y-5' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <ResourceField />
        <PeriodFields />
        <AmountField />
        <NoteField />
        <FormButtons isPending={isPending} onCancel={onClose} />
      </form>
    </Form>
  );
}
