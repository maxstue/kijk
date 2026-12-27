import { Button } from '@kijk/ui/components/button';

interface Props {
  onRetry: () => void;
}

/** Says that the previous readings are missing; the entered values stay and the API still checks them. */
export function ReferencesError({ onRetry }: Props) {
  return (
    <div className='flex flex-wrap items-center gap-3' role='alert'>
      <p className='text-destructive text-sm'>The last readings could not be loaded.</p>
      <Button size='sm' type='button' variant='outline' onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
