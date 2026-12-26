import { chartTheme } from '@kijk/ui/lib/chart';
import { areaY, defineChart, dot, d3Curve, lineY, ruleX } from '@tanstack/charts';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { curveMonotoneX } from 'd3-shape';

import { months } from './constants';
import { type AnnualChartProps } from './types';

interface AnnualChartDefinitionOptions extends AnnualChartProps {
  now: Date;
}
const curve = d3Curve(curveMonotoneX);
/** Tooltip rows do not wrap; the list below the chart shows the whole note. */
const shorten = (note: string) => (note.length > 30 ? `${note.slice(0, 29).trimEnd()}…` : note);

export function createAnnualChartDefinition({ series, events, year, month, unit, now }: AnnualChartDefinitionOptions) {
  const data = series.flatMap((group) => {
    return months.flatMap((_, index) => {
      const future =
        !group.isReference && (year > now.getFullYear() || (year === now.getFullYear() && index > now.getMonth()));
      const value = group.values[index];
      if (future || value == null) {
        return [];
      }
      return [
        {
          id: `${group.label}-${index}`,
          month: index + 1,
          value,
          series: group.label,
          color: group.color,
          segment: `${group.label}-${group.values.slice(0, index).filter((value) => value == null).length}`,
        },
      ];
    });
  });
  const notes = new Map(events.map((event) => [event.month, event.notes]));
  const marked = data.filter((row) => row.series === series[0]?.label && notes.has(row.month));
  return defineChart({
    gradients: series
      .filter((group) => !group.isReference)
      .map((group, index) => ({
        id: `consumption-fill-${index}`,
        x1: 0,
        y1: 0,
        x2: 0,
        y2: 1,
        stops: [
          { offset: 0, color: group.color, opacity: 0.55 },
          { offset: 1, color: group.color, opacity: 0.05 },
        ],
      })),
    marks: [
      ruleX([month], { id: 'selected-month', stroke: 'var(--foreground)', strokeOpacity: 0.06, strokeWidth: 28 }),
      ...series.flatMap((group, index) => {
        const points = data.filter((row) => row.series === group.label);
        const isolated = points.filter((row) => group.values[row.month - 2] == null && group.values[row.month] == null);
        const isolatedSet = new Set(isolated);
        const connected = points.filter((row) => !isolatedSet.has(row));
        const line = lineY(connected, {
          x: 'month',
          y: 'value',
          z: 'segment',
          color: 'series',
          stroke: group.color,
          strokeWidth: group.isReference ? 1.5 : 2,
          ...(group.isReference && { strokeDasharray: '4 4' }),
          curve,
        });
        const dots = dot(isolated, { x: 'month', y: 'value', color: 'series', r: 3 });
        if (group.isReference) {
          return [line, dots];
        }
        return [
          areaY(connected, {
            x: 'month',
            y: 'value',
            z: 'segment',
            color: 'series',
            fill: `url(#consumption-fill-${index})`,
            stroke: 'none',
            curve,
          }),
          line,
          dots,
        ];
      }),
      dot(marked, {
        id: 'events',
        x: 'month',
        y: 'value',
        color: 'series',
        r: 5,
        fill: series[0]?.color,
        stroke: 'var(--card)',
        strokeWidth: 2,
      }),
    ],
    scales: {
      x: {
        scale: scaleLinear().domain([1, 12]),
        axis: {
          line: false,
          tickLabels: { thin: false, fontSize: 10 },
          ticks: {
            size: 0,
            padding: 12,
            values: months.map((_, index) => index + 1),
            format: (value) => (Number.isInteger(Number(value)) ? (months[Number(value) - 1] ?? '') : ''),
          },
        },
      },
      y: { scale: scaleLinear, nice: true, grid: true, axis: { line: false, ticks: { size: 0, padding: 8 } } },
    },
    color: { domain: series.map((group) => group.label), range: series.map((group) => group.color) },
    theme: chartTheme,
    focus: 'group-x',
    tooltip: {
      use: tooltip,
      content: (points) => ({
        title: points[0] ? `${months[points[0].datum.month - 1]} ${year}` : undefined,
        rows: [
          ...points
            .filter(
              (point, index, items) => items.findIndex((candidate) => candidate.datum.id === point.datum.id) === index,
            )
            .map((point) => ({
              label: point.datum.series,
              value: `${point.datum.value.toLocaleString()} ${unit}`,
              color: point.datum.color,
            })),
          ...(notes.get(points[0]?.datum.month) ?? []).map((note) => ({ label: 'Note', value: shorten(note) })),
        ],
      }),
    },
  });
}
