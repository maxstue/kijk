import type { Category, CategorySort } from '@kijk/api/categories/types';
import type { ColumnDef } from '@tanstack/react-table';

import { CategoryRowActions } from '@/app/categories/row-actions';
import { DataTableTitle } from '@/shared/components/data-table';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import type { TableSort } from '@/shared/lib/table-query';

/** Sort orders of the category table, starting with the name. */
export const categorySort: TableSort<CategorySort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Kind', value: 'Kind' },
];

/** Columns of the category table; `canConfigure` enables the management actions. */
export const getCategoryColumns = (canConfigure: boolean): Array<ColumnDef<DataTableFeatures, Category>> => [
  {
    accessorKey: 'name',
    cell: ({ row: { original } }) => (
      <DataTableTitle
        details={original.kind}
        icon={<ResourceIcon className='size-5 shrink-0' color={original.color} name={original.icon} />}
        title={original.name}
      />
    ),
    header: 'Category',
  },
  {
    cell: ({ row }) => <CategoryRowActions canConfigure={canConfigure} row={row} />,
    header: 'Actions',
    id: 'actions',
  },
];
