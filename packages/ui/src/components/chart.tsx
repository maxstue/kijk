'use client';

import type { ChartValue } from '@tanstack/charts';
import { Chart as TanStackChart, type ChartProps } from '@tanstack/charts/react/tooltip';
import { cn } from 'cn';

/** Responsive, keyboard-accessible TanStack chart with the application's tooltip styling. */
export function Chart<TDatum, TXValue extends ChartValue = ChartValue, TYValue extends ChartValue = ChartValue>({
  className,
  renderTooltipBody,
  ...props
}: ChartProps<TDatum, TXValue, TYValue>) {
  return (
    <TanStackChart<TDatum, TXValue, TYValue>
      className={cn(
        'text-muted-foreground w-full min-w-0 text-xs',
        '[--ts-chart-tooltip-background:var(--popover)] [--ts-chart-tooltip-color:var(--popover-foreground)]',
        '[--ts-chart-tooltip-border-radius:0.625rem] [--ts-chart-tooltip-border:1px_solid_var(--border)]',
        '[--ts-chart-tooltip-shadow:0_4px_12px_color-mix(in_srgb,var(--foreground)_10%,transparent)]',
        className,
      )}
      // The library removes its card around a custom body.
      renderTooltipBody={
        renderTooltipBody &&
        ((context) => (
          <div className='bg-popover text-popover-foreground max-w-64 rounded-(--ts-chart-tooltip-border-radius) border px-2.5 py-2 font-medium wrap-anywhere [box-shadow:var(--ts-chart-tooltip-shadow)]'>
            {renderTooltipBody(context)}
          </div>
        ))
      }
      {...props}
    />
  );
}
