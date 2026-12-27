import { Button } from '@kijk/ui/components/button';
import { SpinnerIcon } from '@kijk/ui/components/icons';
import { useQueryClient } from '@tanstack/react-query';
import type { ComponentProps, MouseEvent } from 'react';
import { useTransition } from 'react';
import { toast } from 'sonner';

import { loadReadingsForm } from '@/app/consumptions/readings/options';
import { useSpaceId } from '@/shared/hooks/use-active-space';

interface Props extends Omit<ComponentProps<typeof Button>, 'disabled' | 'onClick'> {
  /** Day of the new entries. */
  date: Date;
  /** Called with the button once the data of the readings form is loaded. */
  onLoaded: (button: HTMLElement) => void;
}

/** Button that loads the data of the readings form before its dialog opens. */
export function ReadingsButton({ children, date, onLoaded, ...props }: Props) {
  const spaceId = useSpaceId();
  const queryClient = useQueryClient();
  const [isLoading, startLoading] = useTransition();

  function handleClick({ currentTarget }: MouseEvent<HTMLElement>) {
    startLoading(async () => {
      try {
        await loadReadingsForm(queryClient, spaceId, date);
        onLoaded(currentTarget);
      } catch (error) {
        toast.error('The form could not be loaded', {
          description: error instanceof Error ? error.message : undefined,
        });
      }
    });
  }

  return (
    <Button {...props} disabled={isLoading} focusableWhenDisabled onClick={handleClick}>
      {isLoading ? <SpinnerIcon className='animate-spin' /> : children}
    </Button>
  );
}
