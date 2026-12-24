import type { dashboardSections } from './constants';

export type ConsumptionView = 'meter' | 'consumption';

export interface AnnualSeries {
  label: string;
  color: string;
  values: Array<number | null>;
  /** Drawn as a pale dashed line to compare the other series with. */
  isReference?: boolean;
}

export interface AnnualChartProps {
  series: AnnualSeries[];
  year: number;
  month: number;
  unit: string;
}

export type DashboardSection = (typeof dashboardSections)[number];
