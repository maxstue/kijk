import { zodResolver } from '@hookform/resolvers/zod';
import * as metersOptions from '@kijk/api/meters/options';
import { Button } from '@kijk/ui/components/button';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { MeterNameField, MeterRoomField } from '@/app/resources/meter-form-fields';
import type { UpdateMeterValues } from '@/app/resources/schemas';
import { updateMeterSchema } from '@/app/resources/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter } from '@/shared/types/domain';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  meter: Meter;
  onClose: () => void;
}

/** Form to rename a meter or move it to another room. */
export function MeterUpdateForm({ meter, onClose }: Props) {
  const { isPending, mutate } = useMutation(metersOptions.updateMutationOptions(useSpaceId()));
  const form = useForm<UpdateMeterValues>({
    defaultValues: { name: meter.name ?? '', room: meter.room ?? '' },
    resolver: zodResolver(updateMeterSchema),
  });

  function onSubmit(values: UpdateMeterValues) {
    mutate(
      { id: meter.id, meter: { ...values, isArchived: meter.isArchived } },
      { onError: showErrorToast, onSuccess: onClose },
    );
  }

  return (
    <Form {...form}>
      <form className='grid items-start gap-3 sm:grid-cols-2' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <MeterNameField />
        <MeterRoomField />
        <div className='flex justify-end gap-2 sm:col-span-2'>
          <Button type='button' variant='ghost' onClick={onClose}>
            Cancel
          </Button>
          <SubmitButton isPending={isPending} label='Save' />
        </div>
      </form>
    </Form>
  );
}
