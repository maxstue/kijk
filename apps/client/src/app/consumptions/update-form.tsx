import { zodResolver } from '@hookform/resolvers/zod';
import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { DialogFooter } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { useMutation, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useFormContext, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { DatePicker } from '@/app/consumptions/date-picker';
import { getSelectableMeters } from '@/app/consumptions/helpers';
import { ReferencesError } from '@/app/consumptions/references-error';
import type { ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { createUpdateSchema, descriptionMaxLength } from '@/app/consumptions/schemas';
import { ValueField } from '@/app/consumptions/value-field';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

interface Props {
  initialData: Consumption;
  onClose: () => void;
}

/** Form to edit a consumption, prefilled with `initialData`. */
export function ConsumptionUpdateForm({ initialData, onClose }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const { isPending, mutate } = useMutation(consumptionsOptions.updateMutationOptions(spaceId));

  const [initialDate] = useState(() => (initialData.date ? new Date(initialData.date) : new Date()));
  // The day the value is compared for; without a valid date, the last one stays.
  const [date, setDate] = useState(initialDate);
  const {
    data: references,
    isError,
    isFetching,
    refetch,
  } = useQuery(consumptionsOptions.referencesQueryOptions(spaceId, date, initialData.id));
  const form = useForm<ConsumptionUpdateFormSchema>({
    defaultValues: {
      id: initialData.id,
      date: initialDate,
      resourceId: initialData.resource.id,
      meterId: initialData.meter.id,
      value: Number(initialData.value),
      valueType: initialData.valueType ?? ValueTypes.ABSOLUTE,
      startsNewMeterSegment: initialData.startsNewMeterSegment,
      description: initialData.description ?? '',
    },
    resolver: zodResolver(createUpdateSchema(references)),
  });
  const valueType = useWatch({ control: form.control, name: 'valueType' });

  function onSubmit(data: ConsumptionUpdateFormSchema) {
    if (!canRecord) {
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
        onError: (error) => toast.error(error.name, { description: error.message }),
        onSuccess: () => {
          toast.success('Entry saved');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='space-y-5' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <div className='grid gap-x-4 gap-y-5 sm:grid-cols-2'>
          <ResourceField />
          <MeterField currentMeterId={initialData.meter.id} />
        </div>
        <FormField
          control={form.control}
          name='date'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Date</FormLabel>
              <FormControl>
                <DatePicker
                  date={field.value}
                  setDate={(nextDate) => {
                    field.onChange(nextDate);
                    setDate((current) => nextDate ?? current);
                    // The previous reading depends on the date.
                    form.clearErrors('value');
                  }}
                />
              </FormControl>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
        {isError ? <ReferencesError onRetry={() => void refetch()} /> : null}
        <ValueField entry={initialData} references={references} />
        {valueType === ValueTypes.ABSOLUTE ? (
          <FormField
            control={form.control}
            name='startsNewMeterSegment'
            render={({ field }) => (
              <FormItem className='grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1'>
                <FormControl>
                  <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                </FormControl>
                <FormLabel>First reading of a new or reset meter</FormLabel>
                <FormDescription className='col-start-2'>
                  The calculation starts again from this reading. Earlier entries stay unchanged.
                </FormDescription>
              </FormItem>
            )}
          />
        ) : null}
        <FormField
          control={form.control}
          name='description'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Input {...field} maxLength={descriptionMaxLength} placeholder='e.g. new fridge' />
              </FormControl>
              <FormDescription>Appears in the chart of the overview.</FormDescription>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!canRecord || isPending || isFetching}
            title={canRecord ? undefined : 'Your role in this space does not allow recording consumptions'}
            type='submit'
          >
            {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : null}
            Save changes
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

function ResourceField() {
  const spaceId = useSpaceId();
  const { control, setValue } = useFormContext<ConsumptionUpdateFormSchema>();
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const items = resources.items.map((resource) => ({ label: resource.name, value: resource.id }));

  return (
    <FormField
      control={control}
      name='resourceId'
      render={({ field, fieldState }) => (
        <FormItem className='content-start'>
          <FormLabel>Resource</FormLabel>
          <Select<string>
            items={items}
            value={field.value}
            onValueChange={(resourceId) => {
              field.onChange(resourceId);
              const selectable = getSelectableMeters(meters, resourceId ?? undefined);
              setValue('meterId', selectable.length > 1 ? '' : selectable[0]?.id);
            }}
          >
            <FormControl>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder='Select a resource' />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldState.error ? <FormMessage /> : null}
        </FormItem>
      )}
    />
  );
}

interface MeterFieldProps {
  currentMeterId: string;
}

/** Only shown when the resource has several meters to choose from. */
function MeterField({ currentMeterId }: MeterFieldProps) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<ConsumptionUpdateFormSchema>();
  const resourceId = useWatch({ control, name: 'resourceId' });
  const { data } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const meters = getSelectableMeters(data, resourceId, currentMeterId);
  if (meters.length < 2) {
    return null;
  }

  return (
    <FormField
      control={control}
      name='meterId'
      render={({ field, fieldState }) => (
        <FormItem className='content-start'>
          <FormLabel>Meter</FormLabel>
          <Select<string>
            items={meters.map((meter) => ({ label: getMeterLabel(meter), value: meter.id }))}
            value={field.value || null}
            onValueChange={field.onChange}
          >
            <FormControl>
              <SelectTrigger className='w-full'>
                <SelectValue placeholder='Select a meter' />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              {meters.map((meter) => (
                <SelectItem key={meter.id} value={meter.id}>
                  {getMeterLabel(meter)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fieldState.error ? <FormMessage /> : null}
        </FormItem>
      )}
    />
  );
}
