import { zodResolver } from '@hookform/resolvers/zod';
import * as costsOptions from '@kijk/api/costs/options';
import type { Cost } from '@kijk/api/costs/types';
import * as resourcesOptions from '@kijk/api/resources/options';
import { Button } from '@kijk/ui/components/button';
import { Checkbox } from '@kijk/ui/components/checkbox';
import { DialogFooter } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@kijk/ui/components/input-group';
import { Label } from '@kijk/ui/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm, useFormContext } from 'react-hook-form';
import { toast } from 'sonner';

import type { CostFormValues } from '@/app/consumptions/costs/schemas';
import { costSchema } from '@/app/consumptions/costs/schemas';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { MonthSwitcher } from '@/shared/components/month-switcher';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { toMonthStart } from '@/shared/utils/months';

/** Values a new cost starts with. */
export interface CostDefaults extends Pick<CostFormValues, 'firstMonth' | 'lastMonth'> {
  resourceId?: string;
}

interface Props {
  /** The cost to edit; its resource cannot be changed. */
  cost?: Cost;
  defaults: CostDefaults;
  onClose: () => void;
}

/** Form to add the cost of a resource, or to edit `cost` when given. */
export function CostForm({ cost, defaults, onClose }: Props) {
  const spaceId = useSpaceId();
  const createMutation = useMutation(costsOptions.createMutationOptions(spaceId));
  const updateMutation = useMutation(costsOptions.updateMutationOptions(spaceId));
  const [hasSeveralMonths, setHasSeveralMonths] = useState(defaults.firstMonth !== defaults.lastMonth);
  const isPending = createMutation.isPending || updateMutation.isPending;
  const form = useForm<CostFormValues>({
    defaultValues: {
      amount: cost ? Number(cost.amount) : Number.NaN,
      firstMonth: defaults.firstMonth,
      lastMonth: defaults.lastMonth,
      note: cost?.note ?? '',
      resourceId: defaults.resourceId ?? '',
    },
    resolver: zodResolver(costSchema),
  });

  function changeHasSeveralMonths(checked: boolean) {
    setHasSeveralMonths(checked);
    if (!checked) {
      form.setValue('lastMonth', form.getValues('firstMonth'));
      form.clearErrors('lastMonth');
    }
  }

  function onSubmit({ resourceId, ...values }: CostFormValues) {
    const callbacks = {
      onError: (error: Error) => toast.error(error.name, { description: error.message }),
      onSuccess: () => {
        toast.success('Cost saved');
        onClose();
      },
    };

    if (cost) {
      updateMutation.mutate({ cost: values, id: cost.id }, callbacks);
      return;
    }

    createMutation.mutate({ ...values, resourceId }, callbacks);
  }

  return (
    <Form {...form}>
      <form className='space-y-5' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <ResourceField disabled={Boolean(cost)} />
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
        <FormField
          control={form.control}
          name='amount'
          render={({ field: { onChange, value, ...field }, fieldState }) => (
            <FormItem>
              <FormLabel>Amount</FormLabel>
              <InputGroup>
                <FormControl>
                  <InputGroupInput
                    inputMode='decimal'
                    min='0'
                    step='0.01'
                    type='number'
                    {...field}
                    value={Number.isNaN(value) ? '' : value}
                    onChange={(event) => onChange(event.target.valueAsNumber)}
                  />
                </FormControl>
                <InputGroupAddon align='inline-end'>€</InputGroupAddon>
              </InputGroup>
              {fieldState.error ? <FormMessage /> : null}
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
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
        <DialogFooter>
          <Button type='button' variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={isPending} type='submit'>
            {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : null}
            Save cost
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

interface ResourceFieldProps {
  disabled: boolean;
}

function ResourceField({ disabled }: ResourceFieldProps) {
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
