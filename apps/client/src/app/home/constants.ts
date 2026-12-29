import { formatAverage, formatNumber } from '@/shared/utils/format';

import type { ConsumptionView } from './types';

/** Calendar labels shared by the overview and its annual charts. */
export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Sections of the dashboard in their display order, all visible by default. */
export const dashboardSections = ['consumptions', 'costs', 'limits', 'budgets', 'finances'] as const;

/** What the consumption chart can show, in the order of its buttons. */
export const consumptionViews = ['consumption', 'daily', 'meter'] as const;

interface ConsumptionViewDetails {
  label: string;
  description: string;
  /** The field of a month that is drawn. */
  field: 'value' | 'dailyAverage' | 'meterReading';
  formatValue: (value: number) => string;
  /** Added to the unit of the resource. */
  unitSuffix: string;
  /** Meter readings only grow, so comparing them with the previous year says nothing. */
  hasComparison: boolean;
  /** Explains a year without any value to draw. */
  emptyHint?: string;
}

export const consumptionViewDetails: Record<ConsumptionView, ConsumptionViewDetails> = {
  consumption: {
    label: 'Consumption',
    description: 'Monthly consumption',
    field: 'value',
    formatValue: formatNumber,
    unitSuffix: '',
    hasComparison: true,
  },
  daily: {
    label: 'Per day',
    description: 'Average consumption per day',
    field: 'dailyAverage',
    formatValue: formatAverage,
    unitSuffix: ' per day',
    hasComparison: true,
    emptyHint: 'No daily average for this year. It needs an earlier entry to count the days from.',
  },
  meter: {
    label: 'Meter reading',
    description: 'Month-end meter reading',
    field: 'meterReading',
    formatValue: formatNumber,
    unitSuffix: '',
    hasComparison: false,
    emptyHint: 'No meter reading for this year. Resources with several meters only show their consumption.',
  },
};
