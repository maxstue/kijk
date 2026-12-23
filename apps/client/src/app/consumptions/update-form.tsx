import { zodResolver } from '@hookform/resolvers/zod';
import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { Suspense, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import {
  ConsumptionDateField,
  ConsumptionMeterField,
  ConsumptionNameField,
  ConsumptionResetField,
  ConsumptionResourceField,
  ConsumptionRunningTotal,
  ConsumptionValueField,
  ConsumptionValueTypeField,
} from '@/app/consumptions/form-fields';
import { getSelectableMeters } from '@/app/consumptions/meters';
import type { ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { consumptionUpdateSchema } from '@/app/consumptions/schemas';
import { Form, FormField } from '@/shared/components/form';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
interface Props {
  consumptions: Consumption[];
  initialData: Consumption;
  onClose: () => void;
}

/** Form to edit a consumption, prefilled with `initialData`. */
export function ConsumptionUpdateForm({ consumptions, onClose, initialData }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const { isPending, mutate } = useMutation(consumptionsOptions.updateMutationOptions(spaceId));
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));

  const [initialDate] = useState(() => (initialData.date ? new Date(initialData.date) : new Date()));
  const form = useForm({
    defaultValues: {
      id: initialData.id,
      name: initialData.name,
      date: initialDate,
      resourceId: initialData.resource.id,
      meterId: initialData.meter.id,
      value: Number(initialData.value),
      valueType: initialData.valueType,
      startsNewMeterSegment: initialData.startsNewMeterSegment,
    },
    resolver: zodResolver(consumptionUpdateSchema),
  });

  const handleError = () => toast('Error updating');

  function onSubmit(data: ConsumptionUpdateFormSchema) {
    if (!canRecord) {
      return;
    }
    if (!data.meterId && getSelectableMeters(meters, data.resourceId, initialData.meter.id).length > 1) {
      form.setError('meterId', { message: 'Select a meter' });
      return;
    }
    mutate(
      {
        consumption: {
          ...data,
          startsNewMeterSegment: data.valueType === ValueTypes.ABSOLUTE && data.startsNewMeterSegment,
        },
        id: data.id,
      },
      {
        onError(error) {
          toast.error(error.name, { description: error.message });
        },
        onSuccess() {
          toast.success('Successfully updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' onSubmit={form.handleSubmit(onSubmit, handleError)} noValidate>
        <FormField control={form.control} name='name' render={(props) => <ConsumptionNameField {...props} />} />
        <ErrorBoundary fallback={<div className='text-destructive-foreground'>Error loading resources</div>}>
          <FormField
            control={form.control}
            name='valueType'
            render={(props) => <ConsumptionValueTypeField {...props} />}
          />
          <FormField control={form.control} name='value' render={(props) => <ConsumptionValueField {...props} />} />
          <Suspense fallback={<Loader className='size-6' />}>
            <FormField
              control={form.control}
              name='resourceId'
              render={(props) => <ConsumptionResourceField {...props} />}
            />
            <FormField
              control={form.control}
              name='meterId'
              render={(props) => <ConsumptionMeterField {...props} currentMeterId={initialData.meter.id} />}
            />
          </Suspense>
        </ErrorBoundary>
        <FormField control={form.control} name='date' render={(props) => <ConsumptionDateField {...props} />} />
        <FormField
          control={form.control}
          name='startsNewMeterSegment'
          render={(props) => <ConsumptionResetField {...props} />}
        />
        <ConsumptionRunningTotal consumptions={consumptions} current={initialData} />
        <Button
          className='mt-6'
          disabled={!canRecord || isPending}
          title={canRecord ? undefined : 'Your role in this space does not allow recording consumptions'}
          type='submit'
        >
          {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : 'Update'}
        </Button>
      </form>
    </Form>
  );
}
