import { useFormContext } from 'react-hook-form';

import { DecimalInput } from '@/shared/components/decimal-input';
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { FormSwitchItem } from '@/shared/components/form-switch-item';
import { SubmitButton } from '@/shared/components/submit-button';
import { VisibilitySelect } from '@/shared/components/visibility-select';

import type { BudgetFieldsValues } from './schemas';

interface Props {
  canPlan: boolean;
  isPersonalSpace: boolean;
  monthLabel: string;
}

export function BudgetFormFields({ canPlan, isPersonalSpace, monthLabel }: Props) {
  const { control } = useFormContext<BudgetFieldsValues>();
  return (
    <>
      <FormField
        control={control}
        name='amount'
        render={({ field }) => (
          <FormItem>
            <FormLabel>Monthly amount (EUR)</FormLabel>
            <FormControl>
              <DecimalInput isMoney {...field} onValueChange={(value) => field.onChange(value ?? Number.NaN)} />
            </FormControl>
            <FormDescription>Applies from {monthLabel} until the next scheduled budget.</FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
      {!isPersonalSpace && (
        <FormField
          control={control}
          name='visibility'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Who uses this budget</FormLabel>
              <VisibilitySelect canShare={canPlan} value={field.value} onChange={field.onChange} />
              <FormDescription>A private budget replaces the shared one of this category for you only.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
      <FormField
        control={control}
        name='active'
        render={({ field }) => (
          <FormSwitchItem
            checked={field.value}
            description='Paused budgets are not evaluated.'
            label='Active'
            onCheckedChange={field.onChange}
          />
        )}
      />
    </>
  );
}

interface BudgetSubmitProps {
  saving: boolean;
  isPending: boolean;
}

export function BudgetSubmit({ saving, isPending }: BudgetSubmitProps) {
  return (
    <>
      {saving && !isPending && (
        <p role='status' className='text-muted-foreground text-sm'>
          Saving a previous change to this category…
        </p>
      )}
      <SubmitButton disabled={saving} className='mt-2' isPending={isPending} label='Save budget' />
    </>
  );
}
