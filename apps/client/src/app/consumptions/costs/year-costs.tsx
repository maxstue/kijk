import type { Cost } from '@kijk/api/costs/types';

import { CostAddButton } from '@/app/consumptions/costs/add-button';
import { CostEntry } from '@/app/consumptions/costs/entry';
import { getYearCosts } from '@/app/consumptions/costs/helpers';
import { toMonthStart } from '@/shared/utils/months';

interface Props {
  costs: Cost[];
  /** Only shows this resource. */
  resourceId?: string;
  year: number;
}

/** All costs of a year with their actions. */
export function YearCosts({ costs, resourceId, year }: Props) {
  const yearCosts = getYearCosts(costs, year).filter((cost) => !resourceId || cost.resource.id === resourceId);

  return (
    <section aria-labelledby='year-costs-heading' className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <div className='space-y-1'>
          <h3 id='year-costs-heading' className='text-lg font-semibold tracking-tight'>
            Costs
          </h3>
          <p className='text-muted-foreground text-sm'>A bill counts for the year it ends in.</p>
        </div>
        <CostAddButton
          defaults={{ firstMonth: toMonthStart(year, 1), lastMonth: toMonthStart(year, 12), resourceId }}
        />
      </div>
      {yearCosts.length === 0 ? (
        <p className='text-muted-foreground rounded-lg border border-dashed px-4 py-8 text-center text-sm'>
          No costs in {year}.
        </p>
      ) : (
        <ul className='divide-y rounded-lg border px-4'>
          {yearCosts.map((cost) => (
            <li key={cost.id}>
              <CostEntry cost={cost} title={cost.resource.name} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
