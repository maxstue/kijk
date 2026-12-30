import { zodResolver } from '@hookform/resolvers/zod';
import * as budgetsOptions from '@kijk/api/budgets/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { useMutation } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';

import { changeBudgetSchema } from '@/app/budgets/schemas';
import type { ChangeBudgetValues } from '@/app/budgets/schemas';
import { Form } from '@/shared/components/form';
import type { Visibility } from '@/shared/components/visibility-select';
import { useActiveSpace, useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { showErrorToast } from '@/shared/utils/error-toast';
import { formatMonthYear, toMonthStart } from '@/shared/utils/months';

import { BudgetCategoryField } from './category-field';
import { BudgetFormFields, BudgetSubmit } from './form-fields';
import { useBudgetSaving } from './use-saving';

interface Props {
  /** Preselects and locks the category when editing an existing budget. */
  categoryId: string;
  drafts?: Readonly<Record<string, number>>;
  initialAmount?: number;
  /** Preselects shared or private when editing an existing budget. */
  initialVisibility?: Visibility;
  /** The month (1-12) from which the budget applies. */
  month: number;
  onClose: () => void;
  year: number;
}

/** Form that sets the monthly budget of an expense category from the selected month on. */
export function ChangeBudgetForm({
  categoryId,
  drafts,
  initialAmount,
  initialVisibility,
  month,
  onClose,
  year,
}: Props) {
  const spaceId = useSpaceId();
  const canPlan = useSpacePermission(SpacePermissions.budgets.plan);
  const isPersonalSpace = useActiveSpace()?.isPersonal ?? false;
  const saveMutation = useMutation(budgetsOptions.setFromMonthMutationOptions(spaceId));
  const monthLabel = formatMonthYear(year, month);
  const form = useForm<ChangeBudgetValues>({
    defaultValues: {
      active: true,
      amount: initialAmount ?? Number.NaN,
      categoryId,
      visibility: canPlan ? (initialVisibility ?? 'Shared') : 'Private',
    },
    resolver: zodResolver(changeBudgetSchema),
  });

  const selected = useWatch({ control: form.control, name: 'categoryId' });
  const saving = useBudgetSaving(selected) || drafts?.[selected] !== undefined;

  function onSubmit(values: ChangeBudgetValues) {
    if (saving || saveMutation.isPending) {
      return;
    }
    saveMutation.mutate(
      { ...values, validFrom: toMonthStart(year, month) },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Budget saved');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid gap-4' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <BudgetCategoryField control={form.control} categoryId={categoryId} />
        <BudgetFormFields canPlan={canPlan} isPersonalSpace={isPersonalSpace} monthLabel={monthLabel} />
        <BudgetSubmit saving={saving} isPending={saveMutation.isPending} />
      </form>
    </Form>
  );
}
