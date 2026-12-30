import * as budgetsOptions from '@kijk/api/budgets/options';
import type { BudgetCategory } from '@kijk/api/budgets/types';
import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';
import { toMonthStart } from '@/shared/utils/months';

import { toCents } from './helpers';

interface PendingSave {
  timer: ReturnType<typeof setTimeout>;
  save: () => void;
}

export function useBudgetAdjustments(year: number, month: number) {
  const spaceId = useSpaceId();
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const pending = useRef(new Map<string, PendingSave>());
  function clearDraft(categoryId: string) {
    setDrafts((previous) => {
      const next = { ...previous };
      delete next[categoryId];
      return next;
    });
  }

  const { mutate } = useMutation({
    ...budgetsOptions.setFromMonthMutationOptions(spaceId),
    onError: showErrorToast,
    onSettled: (_, __, { categoryId }) => clearDraft(categoryId),
  });

  // Leaving the month must not discard the last taps.
  useEffect(() => {
    const saves = pending.current;
    return () => {
      for (const { timer, save } of saves.values()) {
        clearTimeout(timer);
        save();
      }
    };
  }, []);

  function adjust({ categoryId, budgetVisibility, budget }: BudgetCategory, amount: number) {
    if (!budgetVisibility) {
      return;
    }
    clearTimeout(pending.current.get(categoryId)?.timer);
    if (toCents(amount) === toCents(budget)) {
      pending.current.delete(categoryId);
      clearDraft(categoryId);
      return;
    }
    const visibility = budgetVisibility;
    setDrafts((previous) => ({ ...previous, [categoryId]: amount }));
    function save() {
      pending.current.delete(categoryId);
      mutate({
        categoryId,
        amount,
        visibility,
        active: true,
        validFrom: toMonthStart(year, month),
      });
    }
    pending.current.set(categoryId, { timer: setTimeout(save, 500), save });
  }

  return { drafts, adjust };
}
