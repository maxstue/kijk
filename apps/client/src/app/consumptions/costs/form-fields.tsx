import * as resourcesOptions from '@kijk/api/resources/options';
import { Button } from '@kijk/ui/components/button';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { DialogFooter } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { Label } from '@kijk/ui/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';

import type { CostFormValues } from '@/app/consumptions/costs/schemas';
import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { MonthSwitcher } from '@/shared/components/month-switcher';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { toMonthStart } from '@/shared/utils/months';

interface ResourceFieldProps {
  /** The resource of a saved cost cannot be changed. */
  disabled?: boolean;
}

/** What the cost is for. */
export function ResourceField({ disabled }: ResourceFieldProps) {
  const spaceId = useSpaceId();
  const { control } = useFormContext<CostFormValues>();
  const { data } = useSuspenseQuery(resourcesOptions.listQueryOptions(spaceId));
  const items = data.items.map(({ id, name }) => ({ label: name, value: id }));

  return (
    <FormField
      control={control}
      name='resourceId'
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>Resource</FormLabel>
          <Select disabled={disabled} items={items} value={field.value} onValueChange={field.onChange}>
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

/** The months the bill covers; a single month unless the user says otherwise. */
export function PeriodFields() {
  const { clearErrors, getValues, setValue } = useFormContext<CostFormValues>();
  const [hasSeveralMonths, setHasSeveralMonths] = useState(() => getValues('firstMonth') !== getValues('lastMonth'));

  function changeHasSeveralMonths(checked: boolean) {
    setHasSeveralMonths(checked);
    if (!checked) {
      setValue('lastMonth', getValues('firstMonth'));
      clearErrors('lastMonth');
    }
  }

  return (
    <div className='space-y-3'>
      <div className='grid gap-x-4 gap-y-5 sm:grid-cols-2'>
        <MonthField
          isWholePeriod={!hasSeveralMonths}
          label={hasSeveralMonths ? 'First month' : 'Month'}
          name='firstMonth'
        />
        {hasSeveralMonths ? <MonthField label='Last month' name='lastMonth' /> : null}
      </div>
      <Label className='w-fit font-normal'>
        <Checkbox checked={hasSeveralMonths} onCheckedChange={changeHasSeveralMonths} />
        Covers several months
      </Label>
    </div>
  );
}

interface MonthFieldProps {
  /** Whether the bill only covers this month, so the end always follows. */
  isWholePeriod?: boolean;
  label: string;
  name: 'firstMonth' | 'lastMonth';
}

function MonthField({ isWholePeriod = false, label, name }: MonthFieldProps) {
  const { control, getValues, setValue } = useFormContext<CostFormValues>();

  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const [year, month] = field.value.split('-').map(Number);
        return (
          <FormItem>
            {/* The switcher is a group of buttons, which a label cannot point to. */}
            <FormLabel htmlFor={undefined}>{label}</FormLabel>
            <MonthSwitcher
              label={label}
              month={month}
              year={year}
              onChange={(value) => {
                const next = toMonthStart(value.year, value.month);
                field.onChange(next);
                // Moving the start behind the end means a later bill, so the end follows.
                if (isWholePeriod || (name === 'firstMonth' && next > getValues('lastMonth'))) {
                  setValue('lastMonth', next, { shouldValidate: true });
                }
              }}
            />
            {fieldState.error ? <FormMessage /> : null}
          </FormItem>
        );
      }}
    />
  );
}

/** The total of the bill. */
export function AmountField() {
  const { control } = useFormContext<CostFormValues>();
  return (
    <FormField
      control={control}
      name='amount'
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>Amount</FormLabel>
          <InputGroup>
            <FormControl>
              <DecimalInput
                component={InputGroupInput}
                isMoney
                {...field}
                onValueChange={(value) => field.onChange(value ?? Number.NaN)}
              />
            </FormControl>
            <InputGroupAddon align='inline-end'>€</InputGroupAddon>
          </InputGroup>
          {fieldState.error ? <FormMessage /> : null}
        </FormItem>
      )}
    />
  );
}

/** Something to remember about the bill. */
export function NoteField() {
  const { control } = useFormContext<CostFormValues>();
  return (
    <FormField
      control={control}
      name='note'
      render={({ field, fieldState }) => (
        <FormItem>
          <FormLabel>Note (optional)</FormLabel>
          <FormControl>
            <Input {...field} />
          </FormControl>
          {fieldState.error ? <FormMessage /> : null}
        </FormItem>
      )}
    />
  );
}

interface FormButtonsProps {
  isPending: boolean;
  onCancel: () => void;
}

/** Cancels or saves. */
export function FormButtons({ isPending, onCancel }: FormButtonsProps) {
  return (
    <DialogFooter>
      <Button type='button' variant='outline' onClick={onCancel}>
        Cancel
      </Button>
      <Button disabled={isPending} type='submit'>
        {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : null}
        Save cost
      </Button>
    </DialogFooter>
  );
}
