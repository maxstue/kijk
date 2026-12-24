import * as dashboardOptions from '@kijk/api/dashboard/options';
import type { ConsumptionMonth } from '@kijk/api/generated/types';
import { Card, CardHeader, CardTitle, CardDescription, CardAction } from '@kijk/ui/components/card';
import { useQuery } from '@tanstack/react-query';

import { AnnualChart, type AnnualSeries } from './annual-chart';
import { months } from './constants';
import { ConsumptionControls } from './consumption-controls';
import { ConsumptionsEmpty } from './consumptions-empty';
import { DashboardSectionContent } from './section-content';
import type { ConsumptionView } from './types';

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
  const resources = [
    ...new Map(
      query.data?.map((item) => [
        item.resourceId,
        { id: item.resourceId, name: item.name ?? '', unit: item.unit ?? '', color: item.color ?? 'var(--primary)' },
      ]) ?? [],
    ).values(),
  ].sort((left, right) => left.name.localeCompare(right.name) || String(left.id).localeCompare(String(right.id)));
  const selected = resources.find((resource) => resource.id === resourceId) ?? resources[0];
  const isEmpty = query.isSuccess && !selected;
  const series: AnnualSeries[] = selected
    ? [{ label: selected.name, color: selected.color, values: getMonthlyValues(query.data, selected.id, view) }]
    : [];
  const previousValues = getMonthlyValues(previousYear.data, selected?.id, view);
  const hasPreviousYear = view === 'consumption' && previousValues.some((value) => value !== null);
  if (selected && hasPreviousYear) {
    series.push({ label: String(year - 1), color: selected.color, values: previousValues, isReference: true });
  }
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
            <AnnualChart year={year} month={month} unit={selected.unit} series={series} />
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

/** Values of a resource from January to December; `null` for months without one. */
function getMonthlyValues(rows: ConsumptionMonth[] | undefined, resourceId: string | undefined, view: ConsumptionView) {
  return months.map((_, monthIndex) => {
    const row = rows?.find((item) => item.resourceId === resourceId && item.month === monthIndex + 1);
    const value = view === 'meter' ? row?.meterReading : row?.value;
    return value == null ? null : Number(value);
  });
}
