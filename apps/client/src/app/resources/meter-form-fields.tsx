import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { Input } from '@kijk/ui/components/input';
import { useFormContext } from 'react-hook-form';

import type { MeterFormValues } from '@/app/resources/schemas';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';

/** What the meter measures. */
export function MeterNameField() {
  const { control } = useFormContext<MeterFormValues>();
  return (
    <FormField
      control={control}
      name='name'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input maxLength={50} placeholder='Cold water' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Where the meter is. */
export function MeterRoomField() {
  const { control } = useFormContext<MeterFormValues>();
  return (
    <FormField
      control={control}
      name='room'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Room (optional)</FormLabel>
          <FormControl>
            <Input maxLength={50} placeholder='Bathroom' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface MeterSubmitButtonProps {
  isPending: boolean;
  label: string;
}

/** Submits the form. */
export function MeterSubmitButton({ isPending, label }: MeterSubmitButtonProps) {
  return (
    <Button disabled={isPending} type='submit'>
      {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : label}
    </Button>
  );
}
