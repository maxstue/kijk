import { Input } from '@kijk/ui/components/input';
import { useFormContext } from 'react-hook-form';

import type { AccountFormValues } from '@/app/accounts/schemas';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/shared/components/form';
import { VisibilitySelect } from '@/shared/components/visibility-select';

/** How the account is called. */
export function NameField() {
  const { control } = useFormContext<AccountFormValues>();
  return (
    <FormField
      control={control}
      name='name'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Name</FormLabel>
          <FormControl>
            <Input maxLength={100} placeholder='Checking account' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The end of the IBAN, which is all Kijk stores of it. */
export function IbanField() {
  const { control } = useFormContext<AccountFormValues>();
  return (
    <FormField
      control={control}
      name='ibanLast4'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Last four characters of the IBAN</FormLabel>
          <FormControl>
            <Input maxLength={4} placeholder='1234' {...field} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

interface VisibilityFieldProps {
  /** Whether the member may create or keep shared accounts (finances:configure). */
  canShare: boolean;
}

/** Who sees the account; a personal space has only private data and does not need it. */
export function VisibilityField({ canShare }: VisibilityFieldProps) {
  const { control } = useFormContext<AccountFormValues>();
  return (
    <FormField
      control={control}
      name='visibility'
      render={({ field }) => (
        <FormItem>
          <FormLabel>Who sees the account and its transactions</FormLabel>
          <VisibilitySelect canShare={canShare} value={field.value} onChange={field.onChange} />
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
