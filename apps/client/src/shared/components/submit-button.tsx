import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import type { ComponentProps } from 'react';

interface Props extends Pick<ComponentProps<typeof Button>, 'className' | 'disabled' | 'title'> {
  isPending: boolean;
  label: string;
}

/** Submits a form; a spinner replaces the label while it is saved. */
export function SubmitButton({ disabled, isPending, label, ...props }: Props) {
  return (
    <Button {...props} disabled={disabled || isPending} type='submit'>
      {isPending ? <SpinnerIcon className='size-5 animate-spin' /> : label}
    </Button>
  );
}
