import * as resourcesOptions from '@kijk/api/resources/options';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';

import { findReadingBefore } from '@/app/consumptions/helpers';
import { calculateReadingConsumption } from '@/app/consumptions/readings/helpers';
import type { ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { UnusualAmountHint } from '@/app/consumptions/unusual-amount-hint';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { formatEntryDate } from '@/shared/utils/format';

interface Props {
  /** All entries of the space, newest first. */
  consumptions: Consumption[];
  /** The entry as it was saved. */
  entry: Consumption;
}

/** Entry type and value, with the previous reading and the resulting consumption. */
export function ValueField({ consumptions, entry }: Props) {
  const spaceId = useSpaceId();
  const { clearErrors, control, setValue } = useFormContext<ConsumptionUpdateFormSchema>();
  const [date, meterId, resourceId, startsNewMeterSegment, value, valueType = ValueTypes.ABSOLUTE] = useWatch({
    control,
    name: ['date', 'meterId', 'resourceId', 'startsNewMeterSegment', 'value', 'valueType'],
  });
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const unit = resources.items.find((item) => item.id === resourceId)?.unit ?? '';
  const previousEntry = findReadingBefore(consumptions, entry, date, meterId);
  const previous = previousEntry ? Number(previousEntry.calculatedMeterReading) : undefined;
  const isReading = valueType === ValueTypes.ABSOLUTE;

  const consumption =
    isReading && startsNewMeterSegment
      ? undefined
      : calculateReadingConsumption({ replaced: false, value, valueType }, previous);

  let hint = 'The consumed amount, not the number on the meter.';
  if (isReading && (startsNewMeterSegment || !previousEntry)) {
    hint = 'This reading is the starting point.';
  } else if (isReading && previousEntry && previous !== undefined) {
    hint = `Last ${previous.toLocaleString()} ${unit} · ${formatEntryDate(previousEntry.date)}`;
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
            onValueChange={([next]) => {
              if (!next) {
                return;
              }
              field.onChange(next);
              // A meter reading is no amount and the other way round.
              setValue('value', next === entry.valueType ? Number(entry.value) : Number.NaN);
              clearErrors('value');
            }}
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
            {/* The selected entry type above already shows it. */}
            <FormLabel className='sr-only'>{isReading ? 'Meter reading' : 'Consumed amount'}</FormLabel>
            <InputGroup>
              <FormControl>
                <InputGroupInput
                  {...field}
                  autoFocus
                  inputMode='decimal'
                  min={0}
                  step='any'
                  type='number'
                  value={Number.isNaN(field.value) ? '' : field.value}
                  onChange={(event) => field.onChange(event.target.valueAsNumber)}
                  // Typing replaces the value, like in a spreadsheet.
                  onFocus={(event) => event.target.select()}
                />
              </FormControl>
              <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon>
            </InputGroup>
            <FormDescription aria-live='polite'>{hint}</FormDescription>
            {fieldState.error ? <FormMessage /> : null}
            <UnusualAmountHint
              amount={consumption}
              consumptions={consumptions}
              date={date}
              entryId={entry.id}
              meterId={meterId}
              unit={unit}
            />
          </FormItem>
        )}
      />
    </div>
  );
}
