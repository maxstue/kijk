import * as consumptionsOptions from '@kijk/api/consumptions/options';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { useSpaceId } from '@/shared/hooks/use-active-space';

/**
 * What the entries of a day are compared with. Does not suspend, so the entered values stay visible while another day
 * loads. When loading fails, a toast offers to try again until it works or the form is closed.
 */
export function useReferences(date: Date, entryId?: string) {
  const spaceId = useSpaceId();
  const { data, isError, isFetching, refetch } = useQuery(
    consumptionsOptions.referencesQueryOptions(spaceId, date, entryId),
  );
  const hasFailed = isError && !isFetching;

  useEffect(() => {
    if (!hasFailed) {
      return;
    }
    const id = toast.error('The last readings could not be loaded', {
      action: { label: 'Try again', onClick: () => void refetch() },
      closeButton: true,
      description: 'Your input is still here.',
      duration: Infinity,
    });
    return () => {
      toast.dismiss(id);
    };
  }, [hasFailed, refetch]);

  return { data, isFetching };
}
