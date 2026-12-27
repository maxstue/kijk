import type { ConsumptionReference } from '@kijk/api/consumptions/types';
import * as resourcesOptions from '@kijk/api/resources/options';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { ToggleGroup, ToggleGroupItem } from '@kijk/ui/components/toggle-group';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useFormContext, useWatch } from 'react-hook-form';

import { findReference } from '@/app/consumptions/helpers';
import { calculateReadingConsumption } from '@/app/consumptions/readings/helpers';
import type { ConsumptionUpdateFormSchema } from '@/app/consumptions/schemas';
import { UnusualAmountHint } from '@/app/consumptions/unusual-amount-hint';
import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Consumption } from '@/shared/types/domain';
import { ValueTypes } from '@/shared/types/domain';
import { formatEntryDate } from '@/shared/utils/format';

interface Props {
  /** The entry as it was saved. */
  entry: Consumption;
  /** What the entry is compared with; missing until it is loaded. */
  references?: ConsumptionReference[];
}

/** Entry type and value, with the previous reading and the resulting consumption. */
export function ValueField({ entry, references }: Props) {
  const spaceId = useSpaceId();
  const { clearErrors, control, setValue } = useFormContext<ConsumptionUpdateFormSchema>();
  const [meterId, resourceId, startsNewMeterSegment, value, valueType = ValueTypes.ABSOLUTE] = useWatch({
    control,
    name: ['meterId', 'resourceId', 'startsNewMeterSegment', 'value', 'valueType'],
  });
  const { data: resources } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const unit = resources.items.find((item) => item.id === resourceId)?.unit ?? '';
  const reference = findReference(references, meterId);
  const previousReading = reference?.previousReading;
  const previous = previousReading ? Number(previousReading.value) : undefined;
  const isReading = valueType === ValueTypes.ABSOLUTE;

  const consumption =
    isReading && startsNewMeterSegment
      ? undefined
      : calculateReadingConsumption({ replaced: false, value, valueType }, previous);

  let hint = 'The consumed amount, not the number on the meter.';
  if (isReading && (startsNewMeterSegment || !previousReading)) {
    hint = startsNewMeterSegment || references ? 'This reading is the starting point.' : 'Last reading –';
  } else if (isReading && previousReading && previous !== undefined) {
    hint = `Last ${previous.toLocaleString()} ${unit} · ${formatEntryDate(previousReading.date)}`;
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
                <DecimalInput
                  component={InputGroupInput}
                  {...field}
                  autoFocus
                  onValueChange={(value) => field.onChange(value ?? Number.NaN)}
                  // Typing replaces the value, like in a spreadsheet.
                  onFocus={(event) => event.target.select()}
                />
              </FormControl>
              <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon>
            </InputGroup>
            <FormDescription aria-live='polite'>{hint}</FormDescription>
            {fieldState.error ? <FormMessage /> : null}
            <UnusualAmountHint amount={consumption} expectedMaximum={reference?.expectedMaximum} unit={unit} />
          </FormItem>
        )}
      />
    </div>
  );
}
