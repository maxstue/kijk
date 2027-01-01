import * as budgetsOptions from '@kijk/api/budgets/options';
import type { BudgetCategory } from '@kijk/api/budgets/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@kijk/ui/components/card';
import { useSuspenseQuery } from '@tanstack/react-query';
import { PiggyBank } from 'lucide-react';

import { toAmount, toCents } from '@/app/budgets/helpers';
import { EmptyState } from '@/shared/components/empty-state';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { formatStringToCurrency } from '@/shared/utils/format';
import { formatMonthYear } from '@/shared/utils/months';

import { CategoryRow } from './category-row';
import { BudgetBalance, BudgetProgress } from './progress';

interface Props {
  adjusting?: boolean;
  drafts: Readonly<Record<string, number>>;
  onAdjust: (category: BudgetCategory, amount: number) => void;
  /** The evaluated month (1-12). */
  month: number;
  view?: 'budgets' | 'spending';
  year: number;
}

/** Monthly budgets or spending across all expense categories. */
export function BudgetOverview({ adjusting = false, drafts, onAdjust, month, view = 'budgets', year }: Props) {
  const spaceId = useSpaceId();
  const { data } = useSuspenseQuery(budgetsOptions.overviewQueryOptions(spaceId, year, month));
  const budgeted = data.categories.filter((category) => category.budget !== null && category.budget !== undefined);
  const categories = (view === 'budgets' ? budgeted : data.categories).map((category) => ({
    category,
    amount: drafts[category.categoryId] ?? toAmount(category.budget),
    spentCents: toCents(category.spent),
  }));
  const spent = categories.reduce((sum, item) => sum + item.spentCents, 0);
  const planned = categories.reduce((sum, item) => sum + toCents(item.amount), 0);
  return (
    <div className='space-y-4 [@media(max-height:500px)_and_(orientation:landscape)]:space-y-1'>
      {view === 'budgets' && budgeted.length > 0 && (
        <section className='space-y-2 rounded-xl border p-4 tabular-nums [@media(max-height:500px)_and_(orientation:landscape)]:space-y-1 [@media(max-height:500px)_and_(orientation:landscape)]:p-2'>
          <div className='flex flex-wrap items-baseline justify-between gap-2'>
            <h2 className='font-medium'>Monthly budget</h2>
            <BudgetBalance plannedCents={planned} spentCents={spent} />
          </div>
          <BudgetProgress label='Monthly budget used' plannedCents={planned} spentCents={spent} monthly />
          <div className='text-sm'>
            <span>
              <strong>{formatStringToCurrency(spent / 100)}</strong> spent of {formatStringToCurrency(planned / 100)}
            </span>
          </div>
          <p className='text-muted-foreground text-xs'>
            Only budgeted categories count. Changes apply from {formatMonthYear(year, month)} until the next scheduled
            budget.
          </p>
        </section>
      )}
      {view === 'spending' && (
        <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4'>
          <SummaryCard description='Across all expense categories' title='Spent' value={data.totalSpent} />
          <SummaryCard description='Booked in income categories' title='Income' value={data.income} />
          <SummaryCard
            description={`Plus ${formatStringToCurrency(data.uncategorizedIncome)} incoming without category`}
            title='Uncategorized'
            value={data.uncategorizedExpenses}
          />
          <SummaryCard description='Not booked yet, not counted' title='Pending' value={data.pendingExpenses} />
        </div>
      )}
      {categories.length === 0 ? (
        <EmptyState
          description={
            view === 'budgets'
              ? 'Set a budget to plan your spending. All category expenses are available in Category spending.'
              : 'Record categorized transactions to see your spending.'
          }
          icon={PiggyBank}
          title={view === 'budgets' ? 'No budgets this month' : 'No category expenses this month'}
        />
      ) : (
        <section aria-label='Categories'>
          <h2 className='sr-only'>Categories</h2>
          <ul className='divide-y'>
            {categories.map(({ category, amount, spentCents }) => (
              <CategoryRow
                adjusting={adjusting}
                amount={amount}
                spentCents={spentCents}
                savingDraft={drafts[category.categoryId] !== undefined}
                view={view}
                onAdjust={onAdjust}
                key={category.categoryId}
                category={category}
                month={month}
                year={year}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

interface SummaryCardProps {
  description: string;
  title: string;
  value: number | string;
}

function SummaryCard({ description, title, value }: SummaryCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className='text-2xl'>{formatStringToCurrency(value)}</CardTitle>
      </CardHeader>
      <CardContent className='text-muted-foreground text-sm'>{description}</CardContent>
    </Card>
  );
}
