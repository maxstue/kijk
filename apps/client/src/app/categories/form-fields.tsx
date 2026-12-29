import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@kijk/ui/components/select';
import { useFormContext } from 'react-hook-form';

import type { CategoryFormValues } from '@/app/categories/schemas';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';

/** How the category is called. */
export function NameField() {
  const { control } = useFormContext<CategoryFormValues>();
  return (
    <FormField
      control={control}
      name='name'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input maxLength={50} placeholder='Pets' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Whether the category is for expenses or income. */
export function KindField() {
  const { control } = useFormContext<CategoryFormValues>();
  return (
    <FormField
      control={control}
      name='kind'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Kind</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger className='w-full'>
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value='Expense'>Expense</SelectItem>
              <SelectItem value='Income'>Income</SelectItem>
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The color of the category in lists and charts. */
export function ColorField() {
  const { control } = useFormContext<CategoryFormValues>();
  return (
    <FormField
      control={control}
      name='color'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Color</FormLabel>
          <FormControl>
            <Input className='p-1' type='color' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface SubmitButtonProps {
  disabled?: boolean;
  isPending: boolean;
  label: string;
}

/** Submits the form. */
export function SubmitButton({ disabled, isPending, label }: SubmitButtonProps) {
  return (
    <Button className='mt-6' disabled={disabled || isPending} type='submit'>
      {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : label}
    </Button>
  );
}
