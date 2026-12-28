import { Button } from '@kijk/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@kijk/ui/components/dropdown-menu';
import { SlidersHorizontal } from 'lucide-react';
import { useId } from 'react';

import { PageActionLabel } from '@/shared/components/page-toolbar';

import type { DashboardSection } from './types';

const labels: Record<DashboardSection, string> = {
  budgets: 'Budgets',
  consumptions: 'Consumptions',
  costs: 'Costs',
  finances: 'Finances',
  limits: 'Limits',
};

interface Props {
  available: readonly DashboardSection[];
  isDefault: boolean;
  visible: readonly DashboardSection[];
  onReset: () => void;
  onVisibleChange: (section: DashboardSection, isVisible: boolean) => void;
}

/** Shows and hides dashboard sections; the last visible one cannot be hidden. */
export function CustomizeMenu({ available, isDefault, visible, onReset, onVisibleChange }: Props) {
  const storageHintId = useId();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button aria-label='Customize dashboard' variant='ghost' />}>
        <SlidersHorizontal />
        <PageActionLabel>Customize</PageActionLabel>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' aria-describedby={storageHintId} className='w-56'>
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sections</DropdownMenuLabel>
          {available.map((section) => {
            const isVisible = visible.includes(section);
            return (
              <DropdownMenuCheckboxItem
                key={section}
                checked={isVisible}
                disabled={isVisible && visible.length === 1}
                onCheckedChange={(checked) => onVisibleChange(section, checked)}
              >
                {labels[section]}
              </DropdownMenuCheckboxItem>
            );
          })}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem closeOnClick={false} disabled={isDefault} onClick={onReset}>
          Reset to default
        </DropdownMenuItem>
        <p className='text-muted-foreground px-2 py-1.5 text-xs' id={storageHintId}>
          Saved in this browser only.
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
