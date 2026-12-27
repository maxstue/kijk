import { Button } from '@kijk/ui/components/button';

interface Props {
  onRetry: () => void;
}

/** Says that the previous readings are missing; the entered values stay and the API still checks them. */
export function ReferencesError({ onRetry }: Props) {
  return (
    <p className='text-destructive text-sm' role='alert'>
      The last readings could not be loaded.{' '}
      <Button className='h-auto p-0 underline' type='button' variant='link' onClick={onRetry}>
        Try again
      </Button>
    </p>
  );
}
