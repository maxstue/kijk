import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { getMonthFromIndex } from '@/shared/utils/months';

interface Props {
  spaceId: string;
  year: number;
  month: number;
}

/** Explains a year without consumptions and offers recording to members who may. */
export function ConsumptionsEmpty({ spaceId, year, month }: Props) {
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  return (
    <div className='flex flex-col items-start gap-4'>
      <p className='text-muted-foreground'>No consumption data for this year.</p>
      {canRecord ? (
        <Button
          nativeButton={false}
          render={
            <Link
              params={{ spaceId }}
              search={{ month: getMonthFromIndex(month - 1), year }}
              to='/$spaceId/consumptions/readings'
            />
          }
          variant='outline'
        >
          <PlusIcon /> Add consumption
        </Button>
      ) : null}
    </div>
  );
}
