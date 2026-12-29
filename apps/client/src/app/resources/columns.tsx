import type { ResourceSort } from '@kijk/api/resources/types';
import type { ColumnDef } from '@tanstack/react-table';

import { ResourceMetersButton } from '@/app/resources/meters-button';
import { ResourceTypeRowActions } from '@/app/resources/row-actions';
import { DataTableTitle } from '@/shared/components/data-table';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import type { TableSort } from '@/shared/lib/table-query';
import type { Resource } from '@/shared/types/domain';

/** Sort orders of the resource table, starting with the name. */
export const resourceSort: TableSort<ResourceSort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Unit', value: 'Unit' },
];

/** Columns of the resource table; `canManage` enables the management actions. */
export const getResourceTypeColumns = (canManage: boolean): Array<ColumnDef<DataTableFeatures, Resource>> => [
  {
    accessorKey: 'name',
    cell: ({ row: { original } }) => (
      <DataTableTitle
        details={original.unit}
        icon={<ResourceIcon className='size-5 shrink-0' color={original.color} name={original.icon} />}
        title={original.name}
      />
    ),
    header: 'Resource',
  },
  {
    cell: ({ row }) => <ResourceMetersButton canManage={canManage} resource={row.original} />,
    header: 'Meters',
    id: 'meters',
  },
  {
    cell: ({ row }) => <ResourceTypeRowActions canManage={canManage} row={row} />,
    header: 'Actions',
    id: 'actions',
  },
];
