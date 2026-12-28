import { SpacePermissions } from '@kijk/api/spaces/permissions';
import * as usersOptions from '@kijk/api/users/options';
import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';

import { MonthSwitcher } from '@/shared/components/month-switcher';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from '@/shared/components/page-toolbar';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';

import { Budgets } from './budgets';
import { dashboardSections } from './constants';
import { Consumptions } from './consumptions';
import { Costs } from './costs';
import { CustomizeMenu } from './customize-menu';
import { FeaturesPlaceholder } from './features-placeholder';
import { Finances } from './finances';
import { Limits } from './limits';
import { MissingEntries } from './missing-entries';
import type { ConsumptionView } from './types';
import { useVisibleSections } from './use-visible-sections';

interface Props {
  spaceId: string;
  year: number;
  month: number;
  resourceId?: string;
  view: ConsumptionView;
  onResourceChange: (resourceId: string) => void;
  onViewChange: (view: ConsumptionView) => void;
  onChange: (period: { year: number; month: number }) => void;
}

/** Common space overview with independent loading and failure states. */
export function Dashboard({ spaceId, year, month, resourceId, view, onResourceChange, onViewChange, onChange }: Props) {
  const { data: features } = useQuery(usersOptions.featuresQueryOptions());
  const canViewCosts = useSpacePermission(SpacePermissions.consumptions.view);
  // Until the features are known, the finance sections count as available.
  const hasFinances = features?.finances !== false;
  const available = dashboardSections.filter((section) => {
    if (section === 'costs') {
      return canViewCosts;
    }
    return hasFinances || (section !== 'budgets' && section !== 'finances');
  });
  const { isDefault, reset, setVisible, visible } = useVisibleSections(spaceId, available);
  const shown = new Set(visible);
  const period = { month, spaceId, year };
  return (
    <div className='@container/home mx-auto flex w-full max-w-7xl flex-col gap-8 pb-6'>
      <PageToolbar data-guide='dashboard'>
        <PageToolbarControls>
          <MonthSwitcher year={year} month={month} onChange={onChange} />
        </PageToolbarControls>
        <PageToolbarActions>
          <CustomizeMenu
            available={available}
            isDefault={isDefault}
            visible={visible}
            onReset={reset}
            onVisibleChange={setVisible}
          />
        </PageToolbarActions>
      </PageToolbar>
      {shown.has('consumptions') && (
        <>
          <MissingEntries spaceId={spaceId} />
          <Consumptions
            {...period}
            resourceId={resourceId}
            view={view}
            onResourceChange={onResourceChange}
            onViewChange={onViewChange}
          />
        </>
      )}
      {shown.has('costs') && <Costs {...period} />}
      <div
        className={cn(
          'grid min-w-0 items-stretch gap-5 empty:hidden',
          shown.has('limits') && shown.has('budgets') && '@3xl/home:grid-cols-2',
        )}
      >
        {shown.has('limits') && <Limits {...period} />}
        {shown.has('budgets') && features && <Budgets {...period} />}
      </div>
      {shown.has('finances') && features && <Finances {...period} />}
      {!features && (shown.has('finances') || shown.has('budgets')) && (
        <FeaturesPlaceholder title={shown.has('finances') ? 'Finances' : 'Budgets'} />
      )}
    </div>
  );
}
