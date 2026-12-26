import type { dashboardSections } from './constants';

export type ConsumptionView = 'meter' | 'consumption';

export interface AnnualSeries {
  label: string;
  color: string;
  values: Array<number | null>;
  /** Drawn as a dashed line to compare the other series with. */
  isReference?: boolean;
}

/** Notes of the entries in a month, e.g. "new fridge". */
export interface AnnualEvent {
  month: number;
  notes: string[];
}

export interface AnnualChartProps {
  series: AnnualSeries[];
  /** Marked on the first series, which they belong to. */
  events: AnnualEvent[];
  year: number;
  month: number;
  unit: string;
}

export type DashboardSection = (typeof dashboardSections)[number];
