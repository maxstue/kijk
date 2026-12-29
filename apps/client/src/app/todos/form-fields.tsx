import { Button } from '@kijk/ui/components/button';
import { DialogClose, DialogFooter } from '@kijk/ui/components/dialog';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { useFormContext } from 'react-hook-form';

import type { TodoFormValues } from '@/app/todos/schemas';
import { nameMaxLength } from '@/app/todos/schemas';
import { DatePicker } from '@/shared/components/date-picker';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';

/** What is to be done. */
export function NameField() {
  const { control } = useFormContext<TodoFormValues>();
  return (
    <FormField
      control={control}
      name='name'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Todo</FormLabel>
          <FormControl>
            <Input maxLength={nameMaxLength} placeholder='Clean the bathroom' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The next date. */
export function DateField() {
  const { control } = useFormContext<TodoFormValues>();
  return (
    <FormField
      control={control}
      name='dueOn'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Next date</FormLabel>
          <FormControl>
            <DatePicker className='w-full' date={field.value} setDate={(date) => date && field.onChange(date)} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface FormButtonsProps {
  disabled?: boolean;
  isPending: boolean;
  label: string;
}

/** Cancels or submits the dialog. */
export function FormButtons({ disabled, isPending, label }: FormButtonsProps) {
  return (
    <DialogFooter className='mt-4'>
      <DialogClose render={<Button className='max-sm:hidden' variant='outline' />}>Cancel</DialogClose>
      <Button disabled={disabled || isPending} type='submit'>
        {isPending && <SpinnerIcon className='animate-spin' />}
        {label}
      </Button>
    </DialogFooter>
  );
}
