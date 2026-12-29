import { getShownValue } from './helpers';
import type { AnnualSeries } from './types';

interface Props {
  series: AnnualSeries[];
  year: number;
  now: Date;
}

/** Names the lines and the marked months; a single line needs no explanation. */
export function AnnualChartLegend({ series, year, now }: Props) {
  const described = series.find((item) =>
    item.descriptions?.some(
      (descriptions, index) => descriptions.length > 0 && getShownValue(item, year, index, now) !== null,
    ),
  );
  if (series.length === 1 && !described) {
    return null;
  }

  return (
    <ul aria-label='Legend' className='text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs'>
      {series.map((item) => (
        <li key={item.label} className='flex items-center gap-2'>
          <svg aria-hidden className='h-2 w-5 shrink-0' viewBox='0 0 20 8'>
            <line
              stroke={item.color}
              strokeDasharray={item.isReference ? '4 4' : undefined}
              strokeWidth={item.isReference ? 1.5 : 2}
              x1='0'
              x2='20'
              y1='4'
              y2='4'
            />
          </svg>
          {item.label}
        </li>
      ))}
      {described ? (
        <li className='flex items-center gap-2'>
          <span aria-hidden className='size-2 shrink-0 rounded-full' style={{ backgroundColor: described.color }} />
          Month with a description
        </li>
      ) : null}
    </ul>
  );
}
