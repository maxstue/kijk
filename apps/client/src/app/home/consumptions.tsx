import * as dashboardOptions from '@kijk/api/dashboard/options';
import type { ConsumptionMonth } from '@kijk/api/generated/types';
import { Button } from '@kijk/ui/components/button';
import { Card, CardHeader, CardTitle, CardDescription, CardAction } from '@kijk/ui/components/card';
import { useQuery } from '@tanstack/react-query';

import { AnnualChart, type AnnualSeries } from './annual-chart';
import { months } from './constants';
import { ConsumptionControls } from './consumption-controls';
import { ConsumptionsEmpty } from './consumptions-empty';
import { DashboardSectionContent } from './section-content';
import type { AnnualEvent, ConsumptionView } from './types';

interface Props {
  spaceId: string;
  year: number;
  month: number;
  resourceId?: string;
  view: ConsumptionView;
  onResourceChange: (resourceId: string) => void;
  onViewChange: (view: ConsumptionView) => void;
}
/** One full-width chart for the selected resource, preserving its unit and configured color. */
export function Consumptions({ spaceId, year, month, resourceId, view, onResourceChange, onViewChange }: Props) {
  const query = useQuery(dashboardOptions.consumptionsQueryOptions(spaceId, year));
  // Meter readings only grow, so only the consumption is compared with the previous year.
  const previousYear = useQuery({
    ...dashboardOptions.consumptionsQueryOptions(spaceId, year - 1),
    enabled: view === 'consumption',
  });
  const resources = getResources(query.data);
  const selected = resources.find((resource) => resource.id === resourceId) ?? resources[0];
  const isEmpty = query.isSuccess && !selected;
  const series: AnnualSeries[] = selected
    ? [
        { label: selected.name, color: selected.color, values: getMonthlyValues(query.data, selected.id, view) },
        ...getPreviousYearSeries(previousYear.data, selected.id, view, year - 1),
      ]
    : [];
  const hasPreviousYear = series.some((item) => item.isReference);
  return (
    <Card
      role='region'
      aria-label='Consumptions'
      aria-busy={query.isPlaceholderData}
      className='min-w-0 gap-4 shadow-xs'
    >
      <CardHeader className='min-h-16 has-data-[slot=card-action]:grid-cols-1 @3xl/home:has-data-[slot=card-action]:grid-cols-[1fr_auto]'>
        <CardTitle>Consumptions</CardTitle>
        <CardDescription>
          {`January–December ${year} · ${view === 'meter' ? 'Month-end meter reading' : 'Monthly consumption'}`}
          {hasPreviousYear ? ` · Dashed: ${year - 1}` : null}
        </CardDescription>
        {isEmpty ? null : (
          <CardAction className='col-start-1 row-start-3 justify-self-start @3xl/home:col-start-2 @3xl/home:row-start-1 @3xl/home:justify-self-end'>
            <ConsumptionControls
              resources={resources}
              selected={selected}
              view={view}
              onResourceChange={onResourceChange}
              onViewChange={onViewChange}
            />
          </CardAction>
        )}
      </CardHeader>
      <DashboardSectionContent
        size={isEmpty ? 'list' : 'overview'}
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
      >
        {!selected ? (
          <ConsumptionsEmpty month={month} spaceId={spaceId} year={year} />
        ) : (
          <div className='flex min-w-0 flex-col gap-3'>
            {view === 'consumption' && previousYear.isError ? (
              <ComparisonError year={year - 1} onRetry={() => void previousYear.refetch()} />
            ) : null}
            <AnnualChart
              year={year}
              month={month}
              unit={selected.unit}
              series={series}
              events={getEvents(query.data, selected.id)}
            />
            {view === 'meter' && series[0].values.every((value) => value === null) ? (
              <p className='text-muted-foreground text-center text-xs'>
                No meter reading for this year. Resources with several meters only show their consumption.
              </p>
            ) : null}
          </div>
        )}
      </DashboardSectionContent>
    </Card>
  );
}

interface ComparisonErrorProps {
  year: number;
  onRetry: () => void;
}

/** Offers to load the previous year again; the chart of the selected year stays usable. */
function ComparisonError({ year, onRetry }: ComparisonErrorProps) {
  return (
    <output className='flex flex-wrap items-center gap-2 text-sm'>
      <span className='text-muted-foreground'>Could not load {year} for comparison.</span>
      <Button size='sm' variant='outline' onClick={onRetry}>
        Try again
      </Button>
    </output>
  );
}

/** Resources with consumptions, sorted by name. */
function getResources(rows: ConsumptionMonth[] = []) {
  return [
    ...new Map(
      rows.map((item) => [
        item.resourceId,
        { id: item.resourceId, name: item.name ?? '', unit: item.unit ?? '', color: item.color ?? 'var(--primary)' },
      ]),
    ).values(),
  ].sort((left, right) => left.name.localeCompare(right.name) || String(left.id).localeCompare(String(right.id)));
}

/** Months of a resource whose entries have a note, from January to December. */
function getEvents(rows: ConsumptionMonth[] = [], resourceId: string): AnnualEvent[] {
  return rows
    .filter((item) => item.resourceId === resourceId && item.notes.length > 0)
    .map((item) => ({ month: Number(item.month), notes: item.notes }))
    .toSorted((left, right) => left.month - right.month);
}

/** The dashed comparison line; empty for meter readings and for a previous year without consumption. */
function getPreviousYearSeries(
  rows: ConsumptionMonth[] | undefined,
  resourceId: string,
  view: ConsumptionView,
  year: number,
): AnnualSeries[] {
  const values = getMonthlyValues(rows, resourceId, view);
  if (view !== 'consumption' || values.every((value) => value === null)) {
    return [];
  }
  return [{ label: String(year), color: 'var(--muted-foreground)', values, isReference: true }];
}

/** Values of a resource from January to December; `null` for months without one. */
function getMonthlyValues(rows: ConsumptionMonth[] | undefined, resourceId: string, view: ConsumptionView) {
  return months.map((_, monthIndex) => {
    const row = rows?.find((item) => item.resourceId === resourceId && item.month === monthIndex + 1);
    const value = view === 'meter' ? row?.meterReading : row?.value;
    return value == null ? null : Number(value);
  });
}
