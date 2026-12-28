import { Link, createFileRoute } from '@tanstack/react-router';
import { zodValidator } from '@tanstack/zod-adapter';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { z } from 'zod';

import { getEntryDate } from '@/app/consumptions/helpers';
import { ReadingsForm } from '@/app/consumptions/readings/form';
import { loadReadingsForm } from '@/app/consumptions/readings/options';
import { RouteError } from '@/shared/components/errors/route-error';
import { Loader } from '@/shared/components/ui/loaders/loader';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { getMonthFromDate, monthSchema } from '@/shared/utils/months';

const searchSchema = z.object({
  /** Meter whose value has the focus at first. */
  meter: z.string().optional().catch(undefined),
  month: monthSchema.default(getMonthFromDate(new Date())),
  year: z.number().default(new Date().getFullYear()),
});

/** `/consumptions/readings`: record readings or consumed amounts of all meters for the month in the search params. */
export const Route = createFileRoute('/_authenticated/_app/$spaceId/consumptions/readings')({
  validateSearch: zodValidator(searchSchema),
  loaderDeps: ({ search: { month, year } }) => ({ month, year }),
  loader: async ({ params: { spaceId }, context: { queryClient }, deps: { month, year } }) => {
    await loadReadingsForm(queryClient, spaceId, getEntryDate(year, month));
  },
  component: ReadingsPage,
  errorComponent: RouteError,
  head: () => ({ meta: [{ title: 'Add consumption' }] }),
  pendingComponent: () => <Loader className='h-6 w-6' />,
});

function ReadingsPage() {
  const spaceId = useSpaceId();
  const { meter, month, year } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [initialDate] = useState(() => getEntryDate(year, month));

  return (
    <div className='max-w-3xl space-y-6 sm:pt-6'>
      <div className='space-y-2'>
        <Link
          className='text-muted-foreground hover:text-foreground inline-flex items-center gap-2 text-sm'
          params={{ spaceId }}
          search={{ month, year }}
          to='/$spaceId/consumptions'
        >
          <ArrowLeft className='size-4' />
          Consumptions
        </Link>
        <p className='text-muted-foreground text-sm'>
          All your meters on one page. Leave the ones empty that you do not want to record.
        </p>
      </div>
      <ReadingsForm
        autoFocus={meter !== undefined}
        initialDate={initialDate}
        meterId={meter}
        onSaved={(date) =>
          void navigate({
            ignoreBlocker: true,
            params: { spaceId },
            search: { month: getMonthFromDate(date), year: date.getFullYear() },
            to: '/$spaceId/consumptions',
          })
        }
      />
    </div>
  );
}
