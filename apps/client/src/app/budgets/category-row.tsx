import type { BudgetCategory } from '@kijk/api/budgets/types';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Button } from '@kijk/ui/components/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@kijk/ui/components/popover';
import { Clock, LoaderCircle, Minus, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import { ChangeBudgetForm } from '@/app/budgets/change-form';
import { toAmount, toCents } from '@/app/budgets/helpers';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { PrivateBadge } from '@/shared/components/visibility-select';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { formatStringToCurrency } from '@/shared/utils/format';

import { CreateBudgetForm } from './create-form';
import { BudgetBalance, BudgetProgress } from './progress';
import { useBudgetSaving } from './use-saving';

interface Props {
  category: BudgetCategory;
  amount: number;
  spentCents: number;
  savingDraft: boolean;
  adjusting: boolean;
  view: 'budgets' | 'spending';
  onAdjust: (category: BudgetCategory, amount: number) => void;
  month: number;
  year: number;
}

const step = 10;

export function CategoryRow(props: Props) {
  const { spentCents, ...controls } = props;
  const { category, amount, view, adjusting } = controls;
  const plannedCents = toCents(amount);
  const pending = toAmount(category.pending);
  return (
    <li className='space-y-1 py-3 tabular-nums [@media(max-height:500px)_and_(orientation:landscape)]:py-2'>
      <div className='flex flex-wrap items-center justify-between gap-x-2 gap-y-1'>
        <div className='flex min-w-0 flex-1 basis-24 items-center gap-2'>
          <ResourceIcon className='size-5 shrink-0' color={category.color} name={category.icon} />
          <div className='flex min-w-0 flex-wrap items-center gap-x-2'>
            <h3 className='font-medium wrap-anywhere'>{category.name}</h3>
            {category.budgetVisibility === 'Private' && <PrivateBadge />}
            {pending > 0 && <PendingExpenses amount={pending} categoryName={category.name} />}
          </div>
        </div>
        <BudgetControls {...controls} />
      </div>
      {category.budget != null && view === 'budgets' && (
        <BudgetProgress label={`${category.name} budget used`} plannedCents={plannedCents} spentCents={spentCents} />
      )}
      <div className='flex flex-wrap justify-between gap-x-2 text-sm'>
        <span>
          {formatStringToCurrency(category.spent)}
          {category.budget != null && !adjusting ? ` of ${formatStringToCurrency(amount)}` : ' spent'}
        </span>
        {category.budget != null ? (
          <BudgetBalance plannedCents={plannedCents} spentCents={spentCents} />
        ) : (
          <span className='text-muted-foreground'>No budget</span>
        )}
      </div>
    </li>
  );
}

interface PendingExpensesProps {
  amount: number;
  categoryName: string;
}

function PendingExpenses({ amount, categoryName }: PendingExpensesProps) {
  const formattedAmount = formatStringToCurrency(amount);
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        render={
          <Button
            aria-label={`Pending expenses for ${categoryName}: ${formattedAmount}`}
            className='text-muted-foreground'
            size='icon-sm'
            variant='ghost'
          />
        }
      >
        <Clock aria-hidden />
      </PopoverTrigger>
      <PopoverContent className='max-w-[calc(100vw-2rem)]'>
        <PopoverHeader>
          <PopoverTitle>{formattedAmount} pending</PopoverTitle>
          <PopoverDescription>These expenses are included in spending totals once booked.</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  );
}

interface BudgetControlsProps extends Omit<Props, 'spentCents'> {}

function BudgetControls({
  category,
  amount,
  savingDraft,
  adjusting,
  view,
  onAdjust,
  month,
  year,
}: BudgetControlsProps) {
  const canPlan = useSpacePermission(SpacePermissions.budgets.plan);
  const canRecord = useSpacePermission(SpacePermissions.finances.record);
  const saving = useBudgetSaving(category.categoryId);
  const hasBudget = category.budget != null;
  const adjustable =
    adjusting &&
    view === 'budgets' &&
    hasBudget &&
    canRecord &&
    (category.budgetVisibility === 'Private' || (category.budgetVisibility === 'Shared' && canPlan));
  return (
    <div className='ml-auto flex max-w-full flex-wrap items-center justify-end gap-2'>
      {adjustable && (
        <Button
          size='icon-sm'
          variant='outline'
          focusableWhenDisabled
          disabled={saving || amount <= step}
          aria-label={`Decrease ${category.name} budget by €${step}`}
          onClick={() => onAdjust(category, (toCents(amount) - step * 100) / 100)}
        >
          <Minus />
        </Button>
      )}
      {adjustable && <span className='min-w-20 text-center font-medium'>{formatStringToCurrency(amount)}</span>}
      {adjustable && (
        <Button
          size='icon-sm'
          variant='outline'
          focusableWhenDisabled
          disabled={saving}
          aria-label={`Increase ${category.name} budget by €${step}`}
          onClick={() => onAdjust(category, (toCents(amount) + step * 100) / 100)}
        >
          <Plus />
        </Button>
      )}
      {canRecord && (
        <EditBudgetButton
          category={category}
          month={month}
          year={year}
          saving={saving || savingDraft}
          privateOnly={!canPlan}
        />
      )}
    </div>
  );
}

interface EditBudgetButtonProps {
  saving: boolean;
  privateOnly: boolean;
  category: BudgetCategory;
  month: number;
  year: number;
}

/** Opens the budget form of a category; members without budgets:plan may still set private budgets. */
function EditBudgetButton({ category, month, year, saving, privateOnly }: EditBudgetButtonProps) {
  const [showDialog, setShowDialog] = useState(false);
  const hasBudget = category.budget !== null && category.budget !== undefined;

  const action =
    privateOnly && category.budgetVisibility !== 'Private'
      ? 'Set private budget'
      : hasBudget
        ? 'Change budget'
        : 'Set budget';
  return (
    <Dialog open={showDialog} onOpenChange={setShowDialog}>
      {saving && (
        <span className='sr-only' role='status'>
          Saving {category.name} budget…
        </span>
      )}
      <DialogTrigger
        render={
          <Button
            focusableWhenDisabled
            disabled={saving}
            size={hasBudget ? 'icon-sm' : 'sm'}
            aria-label={`${action} for ${category.name}`}
            title={action}
            variant='ghost'
          />
        }
      >
        {saving ? <LoaderCircle className='animate-spin motion-reduce:animate-none' /> : <Pencil />}{' '}
        {!hasBudget && action}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Budget for {category.name}</DialogTitle>
          <DialogDescription>Earlier months keep their previous budget.</DialogDescription>
        </DialogHeader>
        {hasBudget ? (
          <ChangeBudgetForm
            categoryId={category.categoryId}
            initialAmount={hasBudget ? toAmount(category.budget) : undefined}
            initialVisibility={category.budgetVisibility ?? undefined}
            month={month}
            year={year}
            onClose={() => setShowDialog(false)}
          />
        ) : (
          <CreateBudgetForm
            categoryId={category.categoryId}
            month={month}
            year={year}
            onClose={() => setShowDialog(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
