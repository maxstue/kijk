import type { consumptionViews, dashboardSections } from './constants';

export type ConsumptionView = (typeof consumptionViews)[number];

export interface AnnualSeries {
  label: string;
  color: string;
  values: Array<number | null>;
  /** Descriptions of the entries from January to December, e.g. "new fridge"; their months are marked. */
  descriptions?: string[][];
  /** Drawn as a dashed line to compare the other series with. */
  isReference?: boolean;
}

export interface AnnualChartProps {
  series: AnnualSeries[];
  year: number;
  month: number;
  unit: string;
  /** What the values are, e.g. "Electricity · Monthly consumption"; names the table for screen readers. */
  title: string;
  formatValue: (value: number) => string;
}

export type DashboardSection = (typeof dashboardSections)[number];
