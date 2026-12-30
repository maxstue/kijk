import { invalidate } from '@kijk/api/cache';
import { queryKeys } from '@kijk/api/query-keys';
import { keepPreviousData, mutationOptions, queryOptions } from '@tanstack/react-query';

import { setFromMonth, deleteVersion, getOverview, getStatistics, listVersions, updateVersion } from './requests';
import type { Budget, BudgetOverview, SetBudgetRequest, UpdateBudgetData } from './types';

/** Query for all budget versions of the active space. */
export const versionsQueryOptions = (spaceId: string) =>
  queryOptions({
    queryFn: ({ signal }) => listVersions(spaceId, signal),
    queryKey: queryKeys.budgets.list(spaceId),
  });

/** Query for the budget evaluation of a month (`month` is 1-12). */
export const overviewQueryOptions = (spaceId: string, year: number, month: number) =>
  queryOptions({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => getOverview(spaceId, year, month, signal),
    queryKey: queryKeys.budgets.overview(spaceId, year, month),
  });

/** Query for the spending per category over `months` months that end with the given month. */
export const statisticsQueryOptions = (spaceId: string, year: number, month: number, months: number) =>
  queryOptions({
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) => getStatistics(spaceId, year, month, months, signal),
    queryKey: queryKeys.budgets.statistics(spaceId, year, month, months),
  });

function reconcileMonth(overview: BudgetOverview | undefined, saved: Budget) {
  // A change to an already visible version is safe to reconcile. Visibility changes and newly
  // budgeted categories still need the server's view of effective budgets.
  if (!overview || !saved.active) {
    return overview;
  }
  const category = overview.categories.find((item) => item.categoryId === saved.categoryId);
  if (!category || category.budget == null || category.budgetVisibility !== saved.visibility) {
    return overview;
  }
  const amount = Number(saved.amount);
  const spent = Number(category.spent);
  return {
    ...overview,
    totalBudget: Number(overview.totalBudget) - Number(category.budget) + amount,
    categories: overview.categories.map((item) =>
      item === category
        ? {
            ...item,
            budget: saved.amount,
            budgetId: saved.id,
            remaining: amount - spent,
            utilizationPercentage: amount === 0 ? null : (spent / amount) * 100,
            isExceeded: spent > amount,
          }
        : item,
    ),
  };
}

/** Mutation that sets the budget of a category from a month on. */
export const setFromMonthMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationKey: [...queryKeys.budgets.all(spaceId), 'setFromMonth'],
    mutationFn: (data: SetBudgetRequest) => setFromMonth(spaceId, data),
    onSuccess: (saved, { validFrom }, _result, { client }) => {
      const [year, month] = validFrom.split('-').map(Number);
      if (year && month) {
        client.setQueryData<BudgetOverview>(queryKeys.budgets.overview(spaceId, year, month), (overview) =>
          reconcileMonth(overview, saved),
        );
      }
      return invalidate(client, queryKeys.budgets.all(spaceId), queryKeys.dashboard.all(spaceId));
    },
  });

/** Mutation that updates a budget. */
export const updateVersionMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (data: UpdateBudgetData) => updateVersion(spaceId, data),
    onSuccess: (_data, _variables, _result, { client }) =>
      invalidate(client, queryKeys.budgets.all(spaceId), queryKeys.dashboard.all(spaceId)),
  });

/** Mutation that deletes a budget. */
export const deleteVersionMutationOptions = (spaceId: string) =>
  mutationOptions({
    mutationFn: (id: string) => deleteVersion(spaceId, id),
    onSuccess: (_data, _variables, _result, { client }) =>
      invalidate(client, queryKeys.budgets.all(spaceId), queryKeys.dashboard.all(spaceId)),
  });
