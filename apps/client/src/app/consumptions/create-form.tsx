import { zodResolver } from '@hookform/resolvers/zod';
import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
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
import type { ConsumptionCreateFormSchema } from '@/app/consumptions/schemas';
import { consumptionCreateSchema } from '@/app/consumptions/schemas';
import { Form, FormField } from '@/shared/components/form';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { getMonthNumber } from '@/shared/utils/months';
const route = getRouteApi('/_authenticated/_app/$spaceId/consumptions/_overview');

interface Props {
  consumptions: Consumption[];
  onClose: () => void;
}

/** Form to record a consumption; `consumptions` are used to show the running meter total. */
export function ConsumptionCreateForm({ consumptions, onClose }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const { isPending, mutate } = useMutation(consumptionsOptions.recordMutationOptions(spaceId));
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const { month, year } = route.useSearch();

  const [creationDate] = useState(() => {
    const monthIndex = getMonthNumber(month) - 1;
    const lastDay = new Date(year, monthIndex + 1, 0).getDate();
    return new Date(year, monthIndex, Math.min(new Date().getDate(), lastDay));
  });

  const form = useForm({
    defaultValues: {
      date: creationDate,
      name: '',
      resourceId: undefined,
      meterId: undefined,
      value: 0,
      valueType: ValueTypes.ABSOLUTE,
      startsNewMeterSegment: false,
    },
    resolver: zodResolver(consumptionCreateSchema),
  });

  const handleError = () => toast('Error updating');

  function onSubmit(data: ConsumptionCreateFormSchema) {
    if (!canRecord) {
      return;
    }
    if (!data.meterId && getSelectableMeters(meters, data.resourceId).length > 1) {
      form.setError('meterId', { message: 'Select a meter' });
      return;
    }
    mutate(
      {
        ...data,
        startsNewMeterSegment: data.valueType === ValueTypes.ABSOLUTE && data.startsNewMeterSegment,
      },
      {
        onError(error) {
          toast.error(error.name, { description: error.message });
        },
        onSuccess() {
          toast.success('Successfully created');
          onClose();
        },
      },
    );
  }

  return (
    <Suspense fallback={<Loader />}>
      <Form {...form}>
        <form className='flex flex-col gap-4' onSubmit={form.handleSubmit(onSubmit, handleError)} noValidate>
          <FormField control={form.control} name='name' render={(props) => <ConsumptionNameField {...props} />} />
          <ErrorBoundary fallback={<div className='text-destructive-foreground'>Error loading resources</div>}>
            <div>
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
                  render={(props) => <ConsumptionMeterField {...props} />}
                />
              </Suspense>
            </div>
          </ErrorBoundary>
          <FormField control={form.control} name='date' render={(props) => <ConsumptionDateField {...props} />} />
          <FormField
            control={form.control}
            name='startsNewMeterSegment'
            render={(props) => <ConsumptionResetField {...props} />}
          />
          <ConsumptionRunningTotal consumptions={consumptions} />
          <Button
            className='mt-6'
            disabled={!canRecord || isPending}
            title={canRecord ? undefined : 'Your role in this space does not allow recording consumptions'}
            type='submit'
          >
            {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : 'Add'}
          </Button>
        </form>
      </Form>
    </Suspense>
  );
}
