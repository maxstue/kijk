import { Chart } from '@kijk/ui/components/chart';
import { useState } from 'react';

import { createAnnualChartDefinition } from './annual-chart-definition';
import { AnnualChartLegend } from './annual-chart-legend';
import { AnnualValuesTable } from './annual-values-table';
import { months } from './constants';
import { type AnnualChartProps } from './types';

/** Calendar-year area chart. Missing readings split the series instead of inventing a connecting curve. */
export function AnnualChart({ series, year, month, unit, title, formatValue }: AnnualChartProps) {
  const [now] = useState(() => new Date());
  const definition = createAnnualChartDefinition({ series, year, month, unit, title, formatValue, now });
  return (
    <figure className='flex min-w-0 flex-col gap-4' aria-label={`${months[month - 1]} ${year} highlighted in ${unit}`}>
      <AnnualChartLegend series={series} year={year} now={now} />
      <Chart
        ariaLabel={`January to December ${year}, ${unit}`}
        definition={definition}
        height={300}
        renderTooltipBody={({ points, defaultBody }) => (
          <>
            {defaultBody}
            {series
              .flatMap(({ descriptions }) => descriptions?.[points[0].datum.month - 1] ?? [])
              .map((description) => (
                <p key={description} className='mt-1.5 font-normal'>
                  {description}
                </p>
              ))}
          </>
        )}
      />
      <AnnualValuesTable
        groups={series}
        year={year}
        month={month}
        unit={unit}
        title={title}
        formatValue={formatValue}
        now={now}
      />
    </figure>
  );
}

export type { AnnualSeries } from './types';
