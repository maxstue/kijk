import { setFromMonthMutationOptions } from '@kijk/api/budgets/options';
import { useIsMutating } from '@tanstack/react-query';

import { useSpaceId } from '@/shared/hooks/use-active-space';

export function useBudgetSaving(categoryId: string) {
  const spaceId = useSpaceId();
  return (
    useIsMutating({
      mutationKey: setFromMonthMutationOptions(spaceId).mutationKey,
      predicate: ({ state: { variables } }) =>
        typeof variables === 'object' &&
        variables !== null &&
        'categoryId' in variables &&
        variables.categoryId === categoryId,
    }) > 0
  );
}
