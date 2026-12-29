import { zodResolver } from '@hookform/resolvers/zod';
import * as costsOptions from '@kijk/api/costs/options';
import type { Cost } from '@kijk/api/costs/types';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { AmountField, FormButtons, NoteField, PeriodFields, ResourceField } from '@/app/consumptions/costs/form-fields';
import type { UpdateCostValues } from '@/app/consumptions/costs/schemas';
import { updateCostSchema } from '@/app/consumptions/costs/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  cost: Cost;
  onClose: () => void;
}

/** Form to change a cost, whose resource is fixed; it belongs into a dialog. */
export function CostUpdateForm({ cost, onClose }: Props) {
  const { isPending, mutate } = useMutation(costsOptions.updateMutationOptions(useSpaceId()));
  const form = useForm<UpdateCostValues>({
    defaultValues: {
      amount: Number(cost.amount),
      firstMonth: cost.firstMonth,
      lastMonth: cost.lastMonth,
      note: cost.note ?? '',
      resourceId: cost.resource.id,
    },
    resolver: zodResolver(updateCostSchema),
  });

  function onSubmit({ resourceId: _, ...values }: UpdateCostValues) {
    mutate(
      { cost: values, id: cost.id },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Cost saved');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='space-y-5' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <ResourceField disabled />
        <PeriodFields />
        <AmountField />
        <NoteField />
        <FormButtons isPending={isPending} onCancel={onClose} />
      </form>
    </Form>
  );
}
