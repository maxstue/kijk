import { zodResolver } from '@hookform/resolvers/zod';
import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { DialogFooter } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { useForm, useFormContext, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { DatePicker } from '@/app/consumptions/date-picker';
import { findPreviousReading, getSelectableMeters } from '@/app/consumptions/helpers';
import { calculateReadingConsumption } from '@/app/consumptions/readings/helpers';
import type { ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { consumptionUpdateSchema } from '@/app/consumptions/schemas';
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
  const form = useForm<ConsumptionUpdateFormSchema>({
    defaultValues: {
      id: initialData.id,
      date: initialDate,
      resourceId: initialData.resource.id,
      meterId: initialData.meter.id,
      value: Number(initialData.value),
      valueType: initialData.valueType ?? ValueTypes.ABSOLUTE,
      startsNewMeterSegment: initialData.startsNewMeterSegment,
    },
    resolver: zodResolver(consumptionUpdateSchema),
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
                <DatePicker date={field.value} setDate={field.onChange} />
              </FormControl>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
        <ValueField entry={initialData} />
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
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!canRecord || isPending}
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

interface ValueFieldProps {
  /** The entry as it was saved. */
  entry: Consumption;
}

/** Entry type and value, with the previous reading and the resulting consumption. */
function ValueField({ entry }: ValueFieldProps) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<ConsumptionUpdateFormSchema>();
  const [date, meterId, resourceId, startsNewMeterSegment, value, valueType = ValueTypes.ABSOLUTE] = useWatch({
    control,
    name: ['date', 'meterId', 'resourceId', 'startsNewMeterSegment', 'value', 'valueType'],
  });
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  // The previous reading can be from any year.
  const { data: consumptions } = useSuspenseQuery(consumptionsOptions.listQueryOptions(spaceId));
  const unit = resources.items.find((item) => item.id === resourceId)?.unit ?? '';
  const previousEntry = findPreviousReading(getOtherEntries(consumptions, entry, date), meterId, date);
  const previous = previousEntry ? Number(previousEntry.calculatedMeterReading) : undefined;
  const isReading = valueType === ValueTypes.ABSOLUTE;

  let hint = 'The consumed amount, not the number on the meter.';
  if (isReading && (startsNewMeterSegment || !previousEntry)) {
    hint = 'This reading is the starting point.';
  } else if (isReading && previousEntry && previous !== undefined) {
    const consumption = calculateReadingConsumption({ replaced: false, value, valueType }, previous);
    hint = `Last ${previous.toLocaleString()} ${unit} · ${format(parseISO(previousEntry.date), 'dd.MM.yyyy')}`;
    if (consumption !== undefined) {
      hint += ` · Consumption ${consumption.toLocaleString()} ${unit}`;
    }
  }

  return (
    <div className='space-y-3'>
      <FormField
        control={control}
        name='valueType'
        render={({ field }) => (
          <ToggleGroup
            aria-label='Entry type'
            className='w-full'
            spacing={0}
            value={[field.value ?? ValueTypes.ABSOLUTE]}
            variant='outline'
            onValueChange={(values) => values[0] && field.onChange(values[0])}
          >
            <ToggleGroupItem className='flex-1' value={ValueTypes.ABSOLUTE}>
              Meter reading
            </ToggleGroupItem>
            <ToggleGroupItem className='flex-1' value={ValueTypes.RELATIVE}>
              Consumed amount
            </ToggleGroupItem>
          </ToggleGroup>
        )}
      />
      <FormField
        control={control}
        name='value'
        render={({ field, fieldState }) => (
          <FormItem>
            <FormLabel>{isReading ? 'Meter reading' : 'Consumed amount'}</FormLabel>
            <InputGroup>
              <FormControl>
                <InputGroupInput
                  {...field}
                  inputMode='decimal'
                  min={0}
                  step='any'
                  type='number'
                  value={Number.isNaN(field.value) ? '' : field.value}
                  onChange={(event) => field.onChange(event.target.valueAsNumber)}
                />
              </FormControl>
              <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon>
            </InputGroup>
            <FormDescription aria-live='polite'>{hint}</FormDescription>
            {fieldState.error ? <FormMessage /> : null}
          </FormItem>
        )}
      />
    </div>
  );
}

/** Entries the edited one is compared with; on its own day only those recorded before it. */
function getOtherEntries(consumptions: Consumption[], entry: Consumption, date: Date) {
  const isSameDay = format(date, 'yyyy-MM-dd') === entry.date.slice(0, 10);
  return isSameDay
    ? consumptions.slice(consumptions.findIndex((item) => item.id === entry.id) + 1)
    : consumptions.filter((item) => item.id !== entry.id);
}
