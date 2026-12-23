import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { Input } from '@kijk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kijk/ui/components/tooltip';
import { useSuspenseQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { InfoIcon } from 'lucide-react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { ControllerRenderProps, FieldPath } from 'react-hook-form';

import { DatePicker } from '@/app/consumptions/date-picker';
import { getSelectableMeters } from '@/app/consumptions/meters';
import { ResourceUnit } from '@/app/consumptions/resource-unit';
import type { ConsumptionCreateFormSchema, ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { FormControl, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { getMeterLabel } from '@/shared/utils/meters';

const valueTypeItems = [
  { label: 'Meter reading', value: ValueTypes.ABSOLUTE },
  { label: 'Consumption since previous reading', value: ValueTypes.RELATIVE },
];

type ConsumptionFormValues = ConsumptionCreateFormSchema | ConsumptionUpdateFormSchema;
type ConsumptionFieldPath<
  TFormValues extends ConsumptionFormValues,
  TName extends keyof ConsumptionCreateFormSchema,
> = TName & FieldPath<TFormValues>;

interface FieldProps<TFormValues extends ConsumptionFormValues, TName extends keyof ConsumptionCreateFormSchema> {
  className?: string;
  field: ControllerRenderProps<TFormValues, ConsumptionFieldPath<TFormValues, TName>>;
}

interface RunningTotalProps {
  consumptions: Consumption[];
  /** The entry being edited; it is not its own previous reading. */
  current?: Consumption;
}

/** Shows the meter total the entered value results in, based on the previous reading of the meter. */
export function ConsumptionRunningTotal({ consumptions, current }: RunningTotalProps) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<ConsumptionFormValues>();
  const date = useWatch({ control, name: 'date' });
  const resourceId = useWatch({ control, name: 'resourceId' });
  const meterId = useWatch({ control, name: 'meterId' });
  const value = useWatch({ control, name: 'value' });
  const valueType = useWatch({ control, name: 'valueType' });
  const {
    data: { items: resources },
  } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const selectable = getSelectableMeters(meters, resourceId, current?.meter.id);
  const usedMeterId = meterId ?? (selectable.length === 1 ? selectable[0].id : undefined);
  const resource = resources.find((item) => item.id === resourceId);
  const entryDate = date instanceof Date ? format(date, 'yyyy-MM-dd') : '';
  const previousEntry = consumptions.find(
    (item) =>
      item.id !== current?.id &&
      item.meter.id === usedMeterId &&
      item.date.slice(0, 10) <= entryDate &&
      item.calculatedMeterReading != null,
  );
  const numericValue = Number(value);
  // A meter reading is the total itself; a relative value adds to the previous reading, if there is one.
  let total: number | undefined;
  if (valueType === ValueTypes.ABSOLUTE) {
    total = numericValue;
  } else if (previousEntry?.calculatedMeterReading != null) {
    total = Number(previousEntry.calculatedMeterReading) + numericValue;
  }

  return (
    <div className='bg-muted/40 grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-2 rounded-md px-3 py-2 text-sm'>
      <span className='text-muted-foreground'>Running meter total</span>
      <span className='text-right font-medium tabular-nums'>{Number.isFinite(total) ? total : '—'}</span>
      {Number.isFinite(total) ? <ResourceUnit type={resource} /> : <span />}
    </div>
  );
}

/** Name input of the consumption forms. */
export function ConsumptionNameField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'name'>) {
  return (
    <FormItem className={className}>
      <FormLabel>Name</FormLabel>
      <FormControl>
        <Input placeholder='Name' {...field} />
      </FormControl>
      <FormMessage />
    </FormItem>
  );
}

/** Value input of the consumption forms. */
export function ConsumptionValueField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'value'>) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<TFormValues>();
  const resourceId = useWatch<TFormValues>({ control, name: 'resourceId' as FieldPath<TFormValues> });
  const valueType = useWatch<TFormValues>({ control, name: 'valueType' as FieldPath<TFormValues> });
  const {
    data: { items: resources },
  } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const resource = resources.find((item) => item.id === resourceId);

  return (
    <FormItem className={className}>
      <FormLabel className='flex gap-2'>
        {valueType === ValueTypes.ABSOLUTE ? 'Meter reading' : 'Consumption since previous reading'}
        <div className='flex'>
          (<ResourceUnit type={resource} />)
        </div>
      </FormLabel>
      <FormControl>
        <Input
          placeholder={valueType === ValueTypes.ABSOLUTE ? 'Current meter reading' : 'Consumed amount'}
          type='number'
          {...field}
          onChange={(event) => field.onChange(event.target.valueAsNumber)}
        />
      </FormControl>
      <FormMessage />
    </FormItem>
  );
}

/** Choice between a meter reading and a direct consumption amount. */
export function ConsumptionValueTypeField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'valueType'>) {
  return (
    <FormItem className={className}>
      <FormLabel className='flex items-center gap-2'>
        Entry type
        <Tooltip>
          <TooltipTrigger render={<button type='button' aria-label='Explain entry type' />}>
            <InfoIcon className='text-muted-foreground size-4' />
          </TooltipTrigger>
          <TooltipContent>
            <p className='max-w-64 text-sm'>
              {field.value === ValueTypes.ABSOLUTE
                ? 'Enter the cumulative value currently shown on the meter.'
                : 'Enter the consumed amount, not the meter value. It is added to the last known meter reading to calculate the running total.'}
            </p>
          </TooltipContent>
        </Tooltip>
      </FormLabel>

      <Select<ConsumptionCreateFormSchema['valueType']>
        items={valueTypeItems}
        value={field.value}
        onValueChange={field.onChange}
      >
        <FormControl>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {valueTypeItems.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormItem>
  );
}

/** Resource select of the consumption forms. */
export function ConsumptionResourceField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'resourceId'>) {
  const spaceId = useSpaceId();
  const { setValue } = useFormContext<ConsumptionFormValues>();
  const {
    data: { items: resources },
  } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));

  return (
    <FormItem className={className}>
      <FormLabel>Resource</FormLabel>
      <Select<string>
        value={field.value}
        items={resources.map((item) => ({ label: `${item.name} (${item.unit})`, value: item.id }))}
        onValueChange={(resourceId) => {
          field.onChange(resourceId);
          // A meter belongs to one resource.
          setValue('meterId', undefined);
        }}
      >
        <FormControl>
          <SelectTrigger>
            <SelectValue placeholder='Select an energy type' />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {resources.map((item) => (
            <SelectItem key={item.id} value={item.id}>
              <span>
                {item.name}
                <span className='text-muted-foreground text-xs'> ({item.unit})</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FormMessage />
    </FormItem>
  );
}

interface MeterFieldProps<TFormValues extends ConsumptionFormValues> extends FieldProps<TFormValues, 'meterId'> {
  currentMeterId?: string;
}

/** Meter select of the consumption forms; only shown when the resource has several meters to choose from. */
export function ConsumptionMeterField<TFormValues extends ConsumptionFormValues>({
  className,
  currentMeterId,
  field,
}: MeterFieldProps<TFormValues>) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<ConsumptionFormValues>();
  const resourceId = useWatch({ control, name: 'resourceId' });
  const { data } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const meters = getSelectableMeters(data, resourceId, currentMeterId);

  if (meters.length < 2) {
    return null;
  }

  return (
    <FormItem className={className}>
      <FormLabel>Meter</FormLabel>
      <Select<string>
        value={field.value ?? null}
        items={meters.map((meter) => ({ label: getMeterLabel(meter), value: meter.id }))}
        onValueChange={field.onChange}
      >
        <FormControl>
          <SelectTrigger>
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
      <FormMessage />
    </FormItem>
  );
}

/** Date picker of the consumption forms. */
export function ConsumptionDateField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'date'>) {
  return (
    <FormItem className={className}>
      <FormLabel>Date</FormLabel>
      <FormControl>
        <DatePicker date={field.value} setDate={field.onChange} {...field} />
      </FormControl>
      <FormMessage />
    </FormItem>
  );
}

/** Checkbox to start a new meter segment; only shown for meter readings. */
export function ConsumptionResetField<TFormValues extends ConsumptionFormValues>({
  className,
  field,
}: FieldProps<TFormValues, 'startsNewMeterSegment'>) {
  const { control } = useFormContext<TFormValues>();
  const valueType = useWatch<TFormValues>({ control, name: 'valueType' as FieldPath<TFormValues> });

  if (valueType !== ValueTypes.ABSOLUTE) {
    return null;
  }

  return (
    <FormItem className={className}>
      <div className='border-primary/20 bg-primary/5 flex items-start gap-3 rounded-md border border-l-2 p-3'>
        <FormControl>
          <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
        </FormControl>
        <div className='space-y-1 leading-none'>
          <FormLabel>Meter replacement or counter reset</FormLabel>
          <p className='text-muted-foreground text-sm leading-normal'>
            Start a new calculation segment at this reading. Earlier measurement history remains unchanged.
          </p>
        </div>
      </div>
      <FormMessage />
    </FormItem>
  );
}
