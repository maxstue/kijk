import { chartTheme } from '@kijk/ui/lib/chart';
import { areaY, defineChart, dot, d3Curve, lineY, ruleX } from '@tanstack/charts';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { curveMonotoneX } from 'd3-shape';

import { months } from './constants';
import { getShownValue } from './helpers';
import { type AnnualChartProps } from './types';

interface AnnualChartDefinitionOptions extends AnnualChartProps {
  now: Date;
}
const curve = d3Curve(curveMonotoneX);
export function createAnnualChartDefinition({
  series,
  year,
  month,
  unit,
  formatValue,
  now,
}: AnnualChartDefinitionOptions) {
  const data = series.flatMap((group) => {
    return months.flatMap((_, index) => {
      const value = getShownValue(group, year, index, now);
      if (value === null) {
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
        // Hollow, because a filled dot marks a month with a description.
        const dots = dot(isolated, {
          x: 'month',
          y: 'value',
          color: 'series',
          r: 3,
          fill: 'var(--card)',
          stroke: group.color,
          strokeWidth: 1.5,
        });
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
          dot(
            points.filter((row) => group.descriptions?.[row.month - 1]?.length),
            {
              x: 'month',
              y: 'value',
              color: 'series',
              r: 5,
              fill: group.color,
              stroke: 'var(--card)',
              strokeWidth: 2,
            },
          ),
        ];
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
        title: points[0] ? months[points[0].datum.month - 1] : undefined,
        rows: points
          .filter(
            (point, index, items) => items.findIndex((candidate) => candidate.datum.id === point.datum.id) === index,
          )
          .map((point) => ({
            label: point.datum.series,
            value: `${formatValue(point.datum.value)} ${unit}`,
            color: point.datum.color,
          })),
      }),
    },
  });
}
