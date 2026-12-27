import * as limitsOptions from '@kijk/api/limits/options';
import { Tooltip, TooltipContent, TooltipTrigger } from '@kijk/ui/components/tooltip';
import { useSuspenseQuery } from '@tanstack/react-query';
import { TriangleAlert } from 'lucide-react';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter } from '@/shared/types/domain';
import { toSingleLimits } from '@/shared/utils/limits';
import { getRoomKey } from '@/shared/utils/meters';

interface Props {
  /** Only warns about limits that cover this meter; about all limits of the resource when missing. */
  meter?: Pick<Meter, 'room'>;
  resourceId: string;
}

/** Warning icon with tooltip when an active limit of the resource is exceeded. */
export function LimitWarning({ meter, resourceId }: Props) {
  const spaceId = useSpaceId();
  const {
    data: { items: data },
  } = useSuspenseQuery(limitsOptions.listQueryOptions(spaceId));
  const exceededLimits = toSingleLimits(data).filter(
    (limit) =>
      limit.active &&
      limit.isExceeded &&
      limit.resource.id === resourceId &&
      (!meter || !limit.room || getRoomKey(limit.room) === getRoomKey(meter.room)),
  );

  if (exceededLimits.length === 0) {
    return null;
  }

  return (
    <Tooltip>
      <TooltipTrigger render={<span className='inline-flex shrink-0 cursor-help' />}>
        <TriangleAlert
          aria-label='Limit(s) exceeded'
          role='img'
          className='size-4 text-amber-600 dark:text-amber-400'
        />
      </TooltipTrigger>
      <TooltipContent className='flex flex-col items-start justify-start space-y-1'>
        <p className='font-bold'>Limit(s) exceeded</p>
        {exceededLimits.map((limit) => (
          <p key={`${limit.id}-${limit.room}`}>
            {limit.name}: {Number(limit.actualValue).toLocaleString()} of {Number(limit.limit).toLocaleString()}{' '}
            {limit.resource.unit} used{limit.room ? ` in ${limit.room}` : ''} this {limit.period.toLowerCase()}.
          </p>
        ))}
      </TooltipContent>
    </Tooltip>
  );
}
