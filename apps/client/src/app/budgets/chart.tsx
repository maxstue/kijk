import type { BudgetCategory } from '@kijk/api/budgets/types';
import { Chart } from '@kijk/ui/components/chart';
import { chartTheme, getChartTooltipContent } from '@kijk/ui/lib/chart';
import { barY, defineChart, group } from '@tanstack/charts';
import { scaleBand } from '@tanstack/charts/scales/band';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';

import { toAmount } from '@/app/budgets/helpers';
import { formatStringToCurrency } from '@/shared/utils/format';

interface BudgetChartProps {
  categories: BudgetCategory[];
}

/** Bar chart comparing budget and spending per category. */
export function BudgetChart({ categories }: BudgetChartProps) {
  const data = categories.flatMap((category) => [
    { id: `${category.categoryId}-budget`, name: category.name, series: 'Budget', value: toAmount(category.budget) },
    {
      id: `${category.categoryId}-spent`,
      name: category.name,
      series: 'Spent',
      value: Math.max(0, toAmount(category.spent)),
    },
  ]);

  const colors = { Budget: 'var(--muted-foreground)', Spent: 'var(--primary)' };
  const definition = defineChart({
    marks: [barY(data, { x: 'name', y: 'value', z: 'series', color: 'series', layout: group(), radius: 4 })],
    scales: {
      x: { scale: () => scaleBand<string>().padding(0.2), axis: { line: false, ticks: { size: 0, padding: 8 } } },
      y: { scale: scaleLinear, nice: true, grid: true, axis: { line: false, ticks: { size: 0 } } },
    },
    color: { domain: Object.keys(colors), range: Object.values(colors) },
    theme: chartTheme,
    focus: 'group-x',
    tooltip: {
      use: tooltip,
      content: (points, context) => getChartTooltipContent(points, context, formatStringToCurrency),
    },
  });

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      <ul aria-label='Legend' className='text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs'>
        {Object.entries(colors).map(([label, color]) => (
          <li key={label} className='flex items-center gap-2'>
            <span aria-hidden className='size-2 shrink-0 rounded-xs' style={{ backgroundColor: color }} />
            {label}
          </li>
        ))}
      </ul>
      <Chart ariaLabel='Budget and spending per category' definition={definition} height={288} />
    </div>
  );
}
