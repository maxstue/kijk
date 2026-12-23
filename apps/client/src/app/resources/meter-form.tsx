import { zodResolver } from '@hookform/resolvers/zod';
import * as metersOptions from '@kijk/api/meters/options';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { meterSchema } from '@/app/resources/schemas';
import type { MeterFormValues } from '@/app/resources/schemas';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter } from '@/shared/types/domain';

interface Props {
  initialData?: Meter;
  /** Closes the form after editing; without it the form stays open to add the next meter. */
  onClose?: () => void;
  resourceId: string;
}

/** Form to add a meter to a resource, or to edit `initialData` when given. */
export function MeterForm({ initialData, onClose, resourceId }: Props) {
  const spaceId = useSpaceId();
  const createMutation = useMutation(metersOptions.createMutationOptions(spaceId));
  const updateMutation = useMutation(metersOptions.updateMutationOptions(spaceId));
  const isPending = createMutation.isPending || updateMutation.isPending;
  const submitLabel = initialData ? 'Save' : 'Add meter';
  const form = useForm<MeterFormValues>({
    defaultValues: { name: initialData?.name ?? '', room: initialData?.room ?? '' },
    resolver: zodResolver(meterSchema),
  });

  function onSubmit(values: MeterFormValues) {
    const onError = (error: Error) => toast.error(error.name, { description: error.message });

    if (initialData) {
      updateMutation.mutate(
        { id: initialData.id, meter: { ...values, isArchived: initialData.isArchived } },
        { onError, onSuccess: onClose },
      );
      return;
    }

    createMutation.mutate(
      { ...values, resourceId },
      {
        onError,
        onSuccess() {
          // Ready for the next meter, which is often in the same room. A reset field cannot take the focus.
          form.setFocus('name');
          form.reset({ name: '', room: values.room });
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid items-start gap-3 sm:grid-cols-2' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input maxLength={50} placeholder='Cold water' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='room'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Room (optional)</FormLabel>
              <FormControl>
                <Input maxLength={50} placeholder='Bathroom' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className='flex justify-end gap-2 sm:col-span-2'>
          {onClose ? (
            <Button type='button' variant='ghost' onClick={onClose}>
              Cancel
            </Button>
          ) : null}
          <Button disabled={isPending} type='submit'>
            {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
