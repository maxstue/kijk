import type { Category, CategorySort } from '@kijk/api/categories/types';

import { CategoryRowActions } from '@/app/categories/row-actions';
import { DataTableTitle } from '@/shared/components/data-table';
import type { DataTableColumn } from '@/shared/components/data-table';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { TableSort } from '@/shared/lib/table-query';

/** Sort orders of the category table, starting with the name. */
export const categorySort: TableSort<CategorySort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Kind', value: 'Kind' },
];

/** Columns of the category table; `canConfigure` enables the management actions. */
export const getCategoryColumns = (canConfigure: boolean): Array<DataTableColumn<Category>> => [
  {
    id: 'name',
    cell: (category) => (
      <DataTableTitle
        details={category.creatorType === 'System' ? `${category.kind} · Default` : category.kind}
        icon={<ResourceIcon className='size-5 shrink-0' color={category.color} name={category.icon} />}
        title={category.name}
      />
    ),
    header: 'Category',
  },
  {
    cell: (category) => <CategoryRowActions canConfigure={canConfigure} category={category} />,
    header: 'Actions',
    id: 'actions',
  },
];
