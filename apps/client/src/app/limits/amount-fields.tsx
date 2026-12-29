import * as resourcesOptions from '@kijk/api/resources/options';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { useSuspenseQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { useFormContext, useWatch } from 'react-hook-form';

import { sumRooms } from '@/app/limits/helpers';
import type { LimitFormValues } from '@/app/limits/schemas';
import { useSetRooms } from '@/app/limits/use-set-rooms';
import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';

/** The limit of the resource, with an optional part for each of its rooms. */
export function AmountFields() {
  const { control } = useFormContext<LimitFormValues>();
  const spaceId = useSpaceId();
  const {
    data: { items: resources },
  } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const [resourceId, limit, rooms] = useWatch({ control, name: ['resourceId', 'limit', 'rooms'] });
  const setRooms = useSetRooms();
  const unit = resources.find(({ id }) => id === resourceId)?.unit;

  if (rooms.length === 0) {
    return <AmountField label='Limit' name='limit' unit={unit} />;
  }

  const used = sumRooms(rooms);
  const unitSuffix = unit ? ` ${unit}` : '';
  return (
    <fieldset className='grid gap-3'>
      <legend className='mb-3 text-sm font-medium'>Limit</legend>
      <AmountField inline label='Total' name='limit' unit={unit} />
      <div className='grid gap-3 border-l pl-4'>
        {rooms.map(({ room }, index) => (
          <AmountField
            key={room}
            inline
            label={room}
            name={`rooms.${index}.limit`}
            unit={unit}
            onValueChange={(value) => setRooms(rooms.with(index, { limit: value, room }))}
          />
        ))}
      </div>
      <p className={cn('text-muted-foreground text-sm', used > limit && 'text-amber-700 dark:text-amber-400')}>
        {used > 0 && limit > 0
          ? `Rooms use ${used.toLocaleString()} of ${limit.toLocaleString()}${unitSuffix}. `
          : null}
        Leave a room empty to give it no limit.
      </p>
    </fieldset>
  );
}

interface AmountFieldProps {
  /** Shows the label next to the input. */
  inline?: boolean;
  label: string;
  name: 'limit' | `rooms.${number}.limit`;
  unit?: string;
  /** Replaces the change of the field; `null` for an empty input. */
  onValueChange?: (value: number | null) => void;
}

function AmountField({ inline = false, label, name, onValueChange, unit }: AmountFieldProps) {
  const { control } = useFormContext<LimitFormValues>();
  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { value, onChange, ...field }, fieldState }) => (
        <FormItem className={inline ? 'grid-cols-[minmax(0,1fr)_9rem] items-center gap-x-4' : undefined}>
          <FormLabel className={inline ? 'truncate' : undefined} title={inline ? label : undefined}>
            {label}
          </FormLabel>
          <InputGroup>
            <FormControl>
              <DecimalInput
                {...field}
                className={inline ? 'text-right tabular-nums' : undefined}
                component={InputGroupInput}
                value={value ?? undefined}
                onValueChange={(next) => (onValueChange ? onValueChange(next ?? null) : onChange(next ?? Number.NaN))}
              />
            </FormControl>
            {unit ? <InputGroupAddon align='inline-end'>{unit}</InputGroupAddon> : null}
          </InputGroup>
          {!inline || fieldState.error ? (
            <FormMessage className={inline ? 'col-span-full text-right' : undefined} />
          ) : null}
        </FormItem>
      )}
    />
  );
}
