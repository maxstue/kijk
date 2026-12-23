import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@kijk/ui/components/button';
import { Input } from '@kijk/ui/components/input';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';

import type { MeterFormValues } from '@/app/resources/schemas';
import { meterSchema } from '@/app/resources/schemas';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';

interface Props {
  children?: ReactNode;
  defaultValues: MeterFormValues;
  isPending: boolean;
  onSubmit: (data: MeterFormValues, reset: () => void) => void;
  submitLabel: string;
}

/** Name and room of a meter; `children` are extra actions next to the submit button. */
export function MeterForm({ children, defaultValues, isPending, onSubmit, submitLabel }: Props) {
  const form = useForm({ defaultValues, resolver: zodResolver(meterSchema) });

  return (
    <Form {...form}>
      <form
        className='grid items-start gap-3 sm:grid-cols-2'
        onSubmit={form.handleSubmit((data) => onSubmit(data, () => form.reset()))}
        noValidate
      >
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input maxLength={50} placeholder='e.g. Cold water' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='room'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Room (optional)</FormLabel>
              <FormControl>
                <Input maxLength={50} placeholder='e.g. Bathroom' {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className='flex justify-end gap-2 sm:col-span-2'>
          {children}
          <Button disabled={isPending} type='submit'>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}
