import { Button } from '@kijk/ui/components/button';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { format, parseISO } from 'date-fns';
import type { ControllerRenderProps } from 'react-hook-form';
import { useFormContext, useWatch } from 'react-hook-form';

import { findPreviousReading } from '@/app/consumptions/helpers';
import type { ReadingRow as Row } from '@/app/consumptions/readings/helpers';
import { calculateReadingConsumption } from '@/app/consumptions/readings/helpers';
import type { ReadingsFormSchema } from '@/app/consumptions/readings/schemas';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  consumptions: Consumption[];
  /** Position of the reading in the form values. */
  index: number;
  row: Row;
}

/** One meter of the readings form with its last reading, the new one and the resulting consumption. */
export function ReadingRow({ consumptions, index, row: { meter, resource } }: Props) {
  const { clearErrors, control, setValue } = useFormContext<ReadingsFormSchema>();
  const date = useWatch({ control, name: 'date' });
  const reading = useWatch({ control, name: `readings.${index}` });
  const previousEntry = findPreviousReading(consumptions, meter?.id, date);
  const previous = previousEntry ? Number(previousEntry.calculatedMeterReading) : undefined;
  const consumption = calculateReadingConsumption(reading, previous);

  function toggleReplaced() {
    setValue(`readings.${index}.replaced`, !reading.replaced);
    // The rules of the other fields depend on it.
    clearErrors(`readings.${index}`);
  }

  return (
    <div className='space-y-3 px-4 py-3'>
      <FormField
        control={control}
        name={`readings.${index}.value`}
        render={({ field, fieldState }) => (
          <FormItem className='grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1fr)_12rem_8rem]'>
            <div className='flex min-w-0 items-center gap-3 max-sm:col-span-2'>
              <ResourceIcon className='size-5 shrink-0' color={resource.color} name={resource.icon} />
              <div className='min-w-0'>
                <FormLabel className='block truncate font-medium'>
                  {meter?.name ? `${resource.name} · ${meter.name}` : resource.name}
                </FormLabel>
                <div className='flex flex-wrap items-center gap-x-2'>
                  <FormDescription className='text-xs'>
                    {previousEntry && previous !== undefined
                      ? `Last ${previous.toLocaleString()} ${resource.unit} · ${format(parseISO(previousEntry.date), 'dd.MM.yyyy')}`
                      : 'The first reading is the starting point'}
                  </FormDescription>
                  {previousEntry || reading.replaced ? (
                    <Button
                      className='text-muted-foreground h-6 px-0 text-xs underline'
                      type='button'
                      variant='link'
                      onClick={toggleReplaced}
                    >
                      {reading.replaced ? 'Undo replacement' : 'Meter replaced?'}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <ReadingInput field={field} unit={resource.unit} />
            <output className='min-w-20 text-right text-sm font-medium tabular-nums'>
              {consumption === undefined
                ? '—'
                : `${consumption.toLocaleString(undefined, { signDisplay: 'exceptZero' })} ${resource.unit}`}
            </output>
            {fieldState.error ? <FormMessage className='col-span-full sm:text-right' /> : null}
          </FormItem>
        )}
      />
      {reading.replaced ? (
        <div className='bg-muted/40 grid gap-3 rounded-md p-3 sm:grid-cols-2'>
          <FormField
            control={control}
            name={`readings.${index}.finalReading`}
            render={({ field, fieldState }) => (
              <FormItem className='content-start'>
                <FormLabel>Last reading of the old meter</FormLabel>
                <ReadingInput field={field} unit={resource.unit} />
                {fieldState.error ? <FormMessage /> : null}
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name={`readings.${index}.initialReading`}
            render={({ field, fieldState }) => (
              <FormItem className='content-start'>
                <FormLabel>Start of the new meter</FormLabel>
                <ReadingInput field={field} unit={resource.unit} />
                {fieldState.error ? <FormMessage /> : null}
              </FormItem>
            )}
          />
        </div>
      ) : null}
    </div>
  );
}

interface ReadingInputProps {
  field: ControllerRenderProps<ReadingsFormSchema, `readings.${number}.${'value' | 'finalReading' | 'initialReading'}`>;
  unit: string;
}

function ReadingInput({ field, unit }: ReadingInputProps) {
  return (
    <InputGroup>
      <FormControl>
        <InputGroupInput
          {...field}
          inputMode='decimal'
          min={0}
          step='any'
          type='number'
          value={field.value ?? ''}
          onChange={(event) => field.onChange(event.target.value === '' ? undefined : event.target.valueAsNumber)}
        />
      </FormControl>
      <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon>
    </InputGroup>
  );
}
