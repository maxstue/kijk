import { zodResolver } from '@hookform/resolvers/zod';
import * as metersOptions from '@kijk/api/meters/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { MeterNameField, MeterRoomField } from '@/app/resources/meter-form-fields';
import type { CreateMeterValues } from '@/app/resources/schemas';
import { createMeterSchema } from '@/app/resources/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  resourceId: string;
}

/** Form to add meters to a resource; it stays open for the next meter. */
export function MeterCreateForm({ resourceId }: Props) {
  const { isPending, mutate } = useMutation(metersOptions.createMutationOptions(useSpaceId()));
  const form = useForm<CreateMeterValues>({
    defaultValues: { name: '', room: '' },
    resolver: zodResolver(createMeterSchema),
  });

  function onSubmit(values: CreateMeterValues) {
    mutate(
      { ...values, resourceId },
      {
        onError: showErrorToast,
        onSuccess: () => {
          // Ready for the next meter, which is often in the same room. A reset field cannot take the focus.
          form.setFocus('name');
          form.reset({ name: '', room: values.room });
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid items-start gap-3 sm:grid-cols-2' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <MeterNameField />
        <MeterRoomField />
        <div className='flex justify-end gap-2 sm:col-span-2'>
          <SubmitButton isPending={isPending} label='Add meter' />
        </div>
      </form>
    </Form>
  );
}
