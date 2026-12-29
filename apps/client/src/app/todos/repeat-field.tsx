import { Input } from '@kijk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';

import { formatRepeat } from '@/app/todos/helpers';
import type { TodoFormValues } from '@/app/todos/schemas';
import { maxInterval, repeatUnits } from '@/app/todos/schemas';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';

const presets = [
  null,
  { interval: 1, unit: 'Day' },
  { interval: 1, unit: 'Week' },
  { interval: 2, unit: 'Week' },
  { interval: 1, unit: 'Month' },
  { interval: 3, unit: 'Month' },
  { interval: 1, unit: 'Year' },
] as const satisfies ReadonlyArray<TodoFormValues['repeat']>;
const customValue = 'custom';
const options = [
  ...presets.map((repeat) => ({ label: formatRepeat(repeat), value: formatRepeat(repeat) })),
  { label: 'Custom…', value: customValue },
];

/** The usual repetitions, or any other number of days, weeks, months or years. */
export function RepeatField() {
  const { control, getValues, setValue } = useFormContext<TodoFormValues>();
  const [selected, setSelected] = useState(() => {
    const label = formatRepeat(getValues('repeat'));
    return options.some(({ value }) => value === label) ? label : customValue;
  });

  function select(value: string | null) {
    setSelected(value ?? customValue);
    const preset = presets.find((repeat) => formatRepeat(repeat) === value);
    // A custom repetition starts with the one chosen before.
    const repeat = preset === undefined ? (getValues('repeat') ?? { interval: 1, unit: 'Week' }) : preset;
    setValue('repeat', repeat, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <>
      <FormField
        control={control}
        name='repeat'
        render={() => (
          <FormItem>
            <FormLabel>Repeats</FormLabel>
            <Select items={options} value={selected} onValueChange={select}>
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {options.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      {selected === customValue && <CustomRepeat />}
    </>
  );
}

const unitItems = repeatUnits.map((value) => ({ label: `${value}s`, value }));

function CustomRepeat() {
  const { control } = useFormContext<TodoFormValues>();
  return (
    <div className='grid grid-cols-2 gap-4 sm:col-start-2'>
      <FormField
        control={control}
        name='repeat.interval'
        render={({ field: { onChange, value, ...field } }) => (
          <FormItem>
            <FormLabel>Every</FormLabel>
            <FormControl>
              <Input
                {...field}
                inputMode='numeric'
                max={maxInterval}
                min={1}
                type='number'
                value={Number.isNaN(value) ? '' : value}
                onChange={(event) => onChange(event.target.valueAsNumber)}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='repeat.unit'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Unit</FormLabel>
            <Select items={unitItems} value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger className='w-full'>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {unitItems.map(({ label, value }) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
