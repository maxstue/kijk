import type { ConsumptionReference } from '@kijk/api/consumptions/types';
import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { Input } from '@kijk/ui/components/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { MoreHorizontalIcon } from 'lucide-react';
import type { ControllerRenderProps } from 'react-hook-form';
import { useFormContext, useWatch } from 'react-hook-form';

import { findReference } from '@/app/consumptions/helpers';
import type { ReadingRow as Row } from '@/app/consumptions/readings/helpers';
import { calculateReadingConsumption } from '@/app/consumptions/readings/helpers';
import type { ReadingsFormSchema } from '@/app/consumptions/readings/schemas';
import { descriptionMaxLength } from '@/app/consumptions/schemas';
import { UnusualAmountHint } from '@/app/consumptions/unusual-amount-hint';
import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { ValueTypes } from '@/shared/types/domain';
import { formatEntryDate } from '@/shared/utils/format';

interface Props {
  /** Whether the value has the focus at first. */
  autoFocus?: boolean;
  /** Position of the reading in the form values. */
  index: number;
  /** What the entries are compared with; missing when it could not be loaded. */
  references?: ConsumptionReference[];
  row: Row;
}

/** One meter of the readings form with its last reading, the new reading or amount and the resulting consumption. */
export function ReadingRow({ autoFocus, index, references, row: { meter, resource } }: Props) {
  const { clearErrors, control, setValue } = useFormContext<ReadingsFormSchema>();
  const reading = useWatch({ control, name: `readings.${index}` });
  const reference = findReference(references, meter?.id);
  const previousReading = reference?.previousReading;
  const previous = previousReading ? Number(previousReading.value) : undefined;
  const consumption = calculateReadingConsumption(reading, previous);

  const isAmount = reading.valueType === ValueTypes.RELATIVE;
  const label = meter?.name ? `${resource.name} · ${meter.name}` : resource.name;

  let description = references ? 'The first reading is the starting point' : 'Last reading –';
  if (isAmount) {
    description = 'Amount since the last entry';
  } else if (previousReading && previous !== undefined) {
    description = `Last ${previous.toLocaleString()} ${resource.unit} · ${formatEntryDate(previousReading.date)}`;
  }

  function changeMode(mode: Partial<Pick<typeof reading, 'replaced' | 'valueType'>>) {
    setValue(`readings.${index}`, { ...reading, replaced: false, valueType: ValueTypes.ABSOLUTE, ...mode });
    // The rules of the fields depend on it.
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
                <FormLabel className='block truncate font-medium'>{label}</FormLabel>
                <div className='flex flex-wrap items-center gap-x-2'>
                  <FormDescription className='text-xs'>{description}</FormDescription>
                  {reading.replaced || isAmount ? (
                    <Button
                      className='text-muted-foreground h-6 px-0 text-xs underline'
                      type='button'
                      variant='link'
                      onClick={() => changeMode({})}
                    >
                      {isAmount ? 'Enter reading instead' : 'Undo replacement'}
                    </Button>
                  ) : null}
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      aria-label={`Options for ${label}`}
                      className='text-muted-foreground ml-auto'
                      size='icon-sm'
                      title='Options'
                      type='button'
                      variant='ghost'
                    />
                  }
                >
                  <MoreHorizontalIcon />
                </DropdownMenuTrigger>
                <DropdownMenuContent align='end' className='w-56'>
                  <DropdownMenuItem disabled={isAmount} onClick={() => changeMode({ valueType: ValueTypes.RELATIVE })}>
                    Enter amount instead
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={!previousReading || reading.replaced}
                    onClick={() => changeMode({ replaced: true })}
                  >
                    Meter was replaced
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={reading.description !== undefined}
                    onClick={() => setValue(`readings.${index}.description`, '')}
                  >
                    Add a description
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <ReadingInput autoFocus={autoFocus} field={field} unit={resource.unit} />
            <output className='min-w-20 text-right text-sm font-medium tabular-nums'>
              {consumption === undefined
                ? '—'
                : `${consumption.toLocaleString(undefined, { signDisplay: 'exceptZero' })} ${resource.unit}`}
            </output>
            {fieldState.error ? <FormMessage className='col-span-full sm:text-right' /> : null}
            <UnusualAmountHint amount={consumption} expectedMaximum={reference?.expectedMaximum} unit={resource.unit} />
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
      {reading.description === undefined ? null : (
        <FormField
          control={control}
          name={`readings.${index}.description`}
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>Description (optional)</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  maxLength={descriptionMaxLength}
                  placeholder='e.g. new fridge'
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormDescription className='text-xs'>Appears in the chart of the overview.</FormDescription>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
      )}
    </div>
  );
}

interface ReadingInputProps extends Pick<Props, 'autoFocus'> {
  field: ControllerRenderProps<ReadingsFormSchema, `readings.${number}.${'value' | 'finalReading' | 'initialReading'}`>;
  unit: string;
}

function ReadingInput({ autoFocus, field, unit }: ReadingInputProps) {
  return (
    <InputGroup>
      <FormControl>
        <DecimalInput component={InputGroupInput} {...field} autoFocus={autoFocus} onValueChange={field.onChange} />
      </FormControl>
      <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon>
    </InputGroup>
  );
}
