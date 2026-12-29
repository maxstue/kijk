import * as categoryRulesOptions from '@kijk/api/category-rules/options';
import type { CategoryRule, CategoryRuleSort } from '@kijk/api/category-rules/types';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import type { ColumnDef } from '@tanstack/react-table';
import { Sparkles } from 'lucide-react';

import { CategoryRuleRowActions } from '@/app/categories/rule-row-actions';
import { DataTable, DataTableTitle } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { PrivateBadge } from '@/shared/components/visibility-select';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import type { TableControlProps, TableSort } from '@/shared/lib/table-query';

const ruleScopeLabels: Record<CategoryRule['scope'], string> = {
  Counterparty: 'Counterparty account',
  Keyword: 'Purpose contains this word',
  Merchant: 'Merchant name',
};

/** Sort orders of the rule table, starting with what a rule matches. */
export const ruleSort: TableSort<CategoryRuleSort> = [
  { label: 'Matches', value: 'Label' },
  { label: 'Category', value: 'Category' },
];

const getRuleColumns = (canRecord: boolean): Array<ColumnDef<DataTableFeatures, CategoryRule>> => [
  {
    accessorKey: 'label',
    cell: ({ row: { original } }) => (
      <DataTableTitle
        badge={original.visibility === 'Private' && <PrivateBadge />}
        details={ruleScopeLabels[original.scope]}
        title={original.label || 'Unnamed'}
      />
    ),
    header: 'Matches',
  },
  {
    accessorKey: 'categoryName',
    cell: ({ row: { original } }) => (
      <span className='block max-w-32 truncate sm:max-w-60' title={original.categoryName}>
        {original.categoryName}
      </span>
    ),
    header: 'Category',
  },
  {
    cell: ({ row }) => <CategoryRuleRowActions canRecord={canRecord} row={row} />,
    header: 'Actions',
    id: 'actions',
  },
];

interface Props extends TableControlProps {}

/** Remembered category corrections that imports apply automatically, with deleting them. */
export function CategoryRulesSection({ search, onSearchChange }: Props) {
  const spaceId = useSpaceId();
  const canRecord = useSpacePermission(SpacePermissions.finances.record);
  const columns = getRuleColumns(canRecord);

  return (
    <div className='space-y-6'>
      <p className='text-muted-foreground text-sm'>
        Imports give these merchants and counterparties their category automatically. Corrections you make by hand
        always win. To add a rule, change a transaction&apos;s category and choose “Remember”.
      </p>
      <DataTable
        columns={columns}
        emptyState={
          <EmptyState
            description={search.search ? 'Try another search.' : 'Choose “Remember” when you change a category.'}
            icon={Sparkles}
            title={search.search ? 'No matching rules' : 'No rules yet'}
          />
        }
        label='Categorization rules'
        queryOptions={(query) => categoryRulesOptions.listQueryOptions(spaceId, query)}
        search={search}
        sort={ruleSort}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
