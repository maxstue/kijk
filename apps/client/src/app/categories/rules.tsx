import * as categoryRulesOptions from '@kijk/api/category-rules/options';
import type { CategoryRule, CategoryRuleSort } from '@kijk/api/category-rules/types';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Sparkles } from 'lucide-react';

import { CategoryRuleRowActions } from '@/app/categories/rule-row-actions';
import { DataTable, DataTableTitle } from '@/shared/components/data-table';
import type { DataTableColumn } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { PrivateBadge } from '@/shared/components/visibility-select';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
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

const getRuleColumns = (canRecord: boolean): Array<DataTableColumn<CategoryRule>> => [
  {
    id: 'label',
    cell: (rule) => (
      <DataTableTitle
        badge={rule.visibility === 'Private' && <PrivateBadge />}
        details={ruleScopeLabels[rule.scope]}
        title={rule.label || 'Unnamed'}
      />
    ),
    header: 'Matches',
  },
  {
    id: 'categoryName',
    cell: (rule) => (
      <span className='block max-w-32 truncate sm:max-w-60' title={rule.categoryName}>
        {rule.categoryName}
      </span>
    ),
    header: 'Category',
  },
  {
    cell: (rule) => <CategoryRuleRowActions canRecord={canRecord} rule={rule} />,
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
