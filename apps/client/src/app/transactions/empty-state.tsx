import type { TransactionPageQuery } from '@kijk/api/transactions/types';
import { ReceiptText } from 'lucide-react';

import { EmptyState } from '@/shared/components/empty-state';

interface TransactionEmptyStateProps {
  query: TransactionPageQuery;
}

/** Empty state for the selected transaction filters. */
export function TransactionEmptyState({ query }: TransactionEmptyStateProps) {
  let description = 'Record a transaction to fill your budget overview.';
  if (query.uncategorized) {
    description = 'All transactions of this month have a category.';
  } else if (query.categoryIds?.length) {
    description = 'No transactions in the selected categories this month.';
  }

  return (
    <EmptyState
      description={description}
      icon={ReceiptText}
      title={query.uncategorized ? 'Everything is categorized' : 'No transactions'}
    />
  );
}
