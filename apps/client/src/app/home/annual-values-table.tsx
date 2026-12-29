import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';

import { months } from './constants';
import { isUpcoming } from './helpers';
import type { AnnualChartProps, AnnualSeries } from './types';

interface AnnualValuesTableProps extends Pick<AnnualChartProps, 'formatValue' | 'month' | 'title' | 'unit' | 'year'> {
  groups: AnnualSeries[];
  now: Date;
}
export function AnnualValuesTable({ groups, year, month, unit, title, formatValue, now }: AnnualValuesTableProps) {
  return (
    <div className='sr-only'>
      <Table className='mt-3 text-xs'>
        <caption>
          {title} · {year}
        </caption>
        <TableHeader>
          <TableRow>
            <TableHead scope='col'>Month</TableHead>
            {groups.map((group) => (
              <TableHead key={group.label} className='text-right' scope='col'>
                {group.label} ({unit})
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {months.map((label, index) => (
            <TableRow key={label} className={index + 1 === month ? 'bg-muted/60' : ''}>
              <TableHead scope='row'>{label}</TableHead>
              {groups.map((group) => {
                let value = 'No data';
                if (isUpcoming(group, year, index, now)) {
                  value = 'Upcoming';
                } else if (group.values[index] != null) {
                  value = formatValue(group.values[index]);
                }
                return (
                  <TableCell key={group.label} className='text-right tabular-nums'>
                    {value}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
