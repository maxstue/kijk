import { Switch } from '@kijk/ui/components/switch';
import { Calendar, Table2 } from 'lucide-react';

import { DisplayMenu, DisplayOption, DisplayViews } from '@/shared/components/display-menu';
import type { Consumption } from '@/shared/types/domain';

import { hasSingleMeters } from './year-table';

const viewOptions = [
  { icon: Calendar, label: 'Month', value: 'month' },
  { icon: Table2, label: 'Year', value: 'year' },
] as const;

type View = (typeof viewOptions)[number]['value'];

interface Props {
  /** The shown entries, which decide whether there are single meters to hide. */
  consumptions: Consumption[];
  onlyTotals: boolean;
  view: View;
  onOnlyTotalsChange: (onlyTotals: boolean) => void;
  onViewChange: (view: View) => void;
}

/** How the consumption overview shows its entries. */
export function ConsumptionDisplay({ consumptions, onlyTotals, onOnlyTotalsChange, onViewChange, view }: Props) {
  return (
    <DisplayMenu>
      <DisplayViews label='Period' options={viewOptions} value={view} onChange={onViewChange} />
      {view === 'year' && hasSingleMeters(consumptions) ? (
        <DisplayOption label='Only totals'>
          <Switch checked={onlyTotals} onCheckedChange={onOnlyTotalsChange} />
        </DisplayOption>
      ) : null}
    </DisplayMenu>
  );
}
