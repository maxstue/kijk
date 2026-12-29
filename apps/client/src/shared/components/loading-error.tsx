import { Button } from '@kijk/ui/components/button';

interface Props {
  message: string;
  onRetry: () => void;
}

/** Says that the content of a page could not be loaded, and offers another try. */
export function LoadingError({ message, onRetry }: Props) {
  return (
    <div role='alert'>
      {message}{' '}
      <Button variant='outline' onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
