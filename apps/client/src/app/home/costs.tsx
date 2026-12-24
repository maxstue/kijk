import * as costsOptions from '@kijk/api/costs/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@kijk/ui/components/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { PlusIcon } from 'lucide-react';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { findMonthCost, formatCoveredMonths, formatPeriod, getCostChange, sumYearCosts } from '@/shared/utils/costs';
import { formatChange, formatStringToCurrency } from '@/shared/utils/format';
import { toMonthStart } from '@/shared/utils/months';

import { DashboardSectionContent } from './section-content';

interface Props {
  spaceId: string;
  year: number;
  month: number;
}

/** What each resource cost in the selected month and year. */
export function Costs({ spaceId, year, month }: Props) {
  const query = useQuery(costsOptions.listQueryOptions(spaceId));
  const canRecord = useSpacePermission(SpacePermissions.consumptions.record);
  const monthStart = toMonthStart(year, month);
  const costs = query.data ?? [];
  const resources = [...new Map(costs.map(({ resource }) => [resource.id, resource])).values()].sort((left, right) =>
    left.name.localeCompare(right.name),
  );
  const rows = resources
    .map((resource) => {
      const monthCost = findMonthCost(costs, resource.id, year, month);
      const yearCost = sumYearCosts(costs, resource.id, year);
      return {
        change: getCostChange(yearCost, sumYearCosts(costs, resource.id, year - 1)),
        // The bill of several months has no amount for a single one.
        longerBill: monthCost && monthCost.firstMonth !== monthCost.lastMonth ? monthCost : undefined,
        monthAmount: monthCost && monthCost.firstMonth === monthCost.lastMonth ? Number(monthCost.amount) : undefined,
        resource,
        yearCost,
      };
    })
    .filter(({ longerBill, monthAmount, yearCost }) => longerBill || monthAmount !== undefined || yearCost);
  // A total without the bills that have no amount for the month would look too low.
  const monthTotal = rows.every((row) => row.monthAmount !== undefined)
    ? rows.reduce((total, row) => total + (row.monthAmount ?? 0), 0)
    : undefined;
  const yearTotal = rows.reduce((total, row) => total + (row.yearCost?.amount ?? 0), 0);

  return (
    <Card role='region' aria-label='Costs' className='min-w-0 gap-4 shadow-xs'>
      <CardHeader className='min-h-16'>
        <CardTitle>Costs</CardTitle>
        <CardDescription>Your bills per resource. A bill counts for the year it ends in.</CardDescription>
      </CardHeader>
      <DashboardSectionContent
        size='table'
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
      >
        {rows.length === 0 ? (
          <div className='flex flex-col items-start gap-4'>
            <p className='text-muted-foreground'>No costs in {year}.</p>
            {canRecord ? (
              <Button
                nativeButton={false}
                render={<Link params={{ spaceId }} search={{ view: 'year', year }} to='/$spaceId/consumptions' />}
                variant='outline'
              >
                <PlusIcon /> Add costs
              </Button>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className='pl-0'>Resource</TableHead>
                <TableHead className='text-right'>
                  {formatPeriod({ firstMonth: monthStart, lastMonth: monthStart })}
                </TableHead>
                <TableHead className='pr-0 text-right'>{year}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map(({ change, longerBill, monthAmount, resource, yearCost }) => (
                <TableRow key={resource.id}>
                  <TableHead className='pl-0 font-medium whitespace-normal' scope='row'>
                    <span className='flex items-center gap-2'>
                      <span className='size-2 shrink-0 rounded-full' style={{ backgroundColor: resource.color }} />
                      {resource.name}
                    </span>
                  </TableHead>
                  <TableCell className='text-right tabular-nums'>
                    {monthAmount === undefined ? (
                      <span className='text-muted-foreground text-xs whitespace-normal'>
                        {longerBill ? `In bill ${formatPeriod(longerBill)}` : '–'}
                      </span>
                    ) : (
                      formatStringToCurrency(monthAmount)
                    )}
                  </TableCell>
                  <TableCell className='pr-0 text-right tabular-nums'>
                    {yearCost ? formatStringToCurrency(yearCost.amount) : '–'}
                    {yearCost && yearCost.months !== 12 ? (
                      <span className='text-muted-foreground block text-xs'>{formatCoveredMonths(yearCost)}</span>
                    ) : null}
                    {change === undefined ? null : (
                      <span className='text-muted-foreground block text-xs'>
                        {formatChange(change)} vs. {year - 1}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            {rows.length > 1 ? (
              <TableFooter className='bg-transparent'>
                <TableRow>
                  <TableHead className='pl-0' scope='row'>
                    Total
                  </TableHead>
                  <TableCell className='text-right tabular-nums'>
                    {monthTotal === undefined ? '–' : formatStringToCurrency(monthTotal)}
                  </TableCell>
                  <TableCell className='pr-0 text-right tabular-nums'>{formatStringToCurrency(yearTotal)}</TableCell>
                </TableRow>
              </TableFooter>
            ) : null}
          </Table>
        )}
        {rows.length === 0 ? null : (
          <Link
            className='text-muted-foreground hover:text-foreground text-sm font-medium transition-colors'
            params={{ spaceId }}
            search={{ view: 'year', year }}
            to='/$spaceId/consumptions'
          >
            View all costs
          </Link>
        )}
      </DashboardSectionContent>
    </Card>
  );
}
