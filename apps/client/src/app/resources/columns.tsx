import type { ResourceSort } from '@kijk/api/resources/types';
import { Badge } from '@kijk/ui/components/badge';
import { Button } from '@kijk/ui/components/button';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowUpDown } from 'lucide-react';

import { ResourceMetersButton } from '@/app/resources/meters-button';
import { ResourceTypeRowActions } from '@/app/resources/row-actions';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import type { TableSort } from '@/shared/lib/table-query';
import type { Resource } from '@/shared/types/domain';

/** Sortable columns of the resource table and its initial sort (by name). */
export const resourceSort: TableSort<ResourceSort> = {
  columns: { color: 'Color', creatorType: 'CreatorType', name: 'Name', unit: 'Unit' },
  defaultSort: { desc: false, id: 'name' },
};

/** Columns of the resource table; `canManage` enables the management actions. */
export const getResourceTypeColumns = (canManage: boolean): Array<ColumnDef<DataTableFeatures, Resource>> => [
  {
    accessorKey: 'name',
    cell: ({ row }) => (
      <div className='flex items-center gap-2'>
        <ResourceIcon className='size-4' color={row.original.color} name={row.original.icon} />
        <span>{row.original.name}</span>
      </div>
    ),
    header: ({ column }) => (
      <Button variant='ghost' onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Name
        <ArrowUpDown className='ml-2 h-4 w-4' />
      </Button>
    ),
  },
  {
    accessorKey: 'unit',
    header: ({ column }) => (
      <Button variant='ghost' onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Unit
        <ArrowUpDown className='ml-2 h-4 w-4' />
      </Button>
    ),
  },
  {
    cell: ({ row }) => <ResourceMetersButton canManage={canManage} resource={row.original} />,
    header: 'Meters',
    id: 'meters',
  },
  {
    accessorKey: 'color',
    cell: ({ row }) => {
      const colorValue = row.getValue<string>('color');
      return (
        <div className='flex items-center gap-2'>
          <span className='size-4 rounded-full border' style={{ backgroundColor: colorValue }} />
          <span>{colorValue}</span>
        </div>
      );
    },
    header: ({ column }) => (
      <Button variant='ghost' onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Color
        <ArrowUpDown className='ml-2 h-4 w-4' />
      </Button>
    ),
  },
  {
    accessorKey: 'creatorType',
    cell: ({ row }) => {
      const creatorType = row.getValue<string>('creatorType');
      return (
        <Badge variant={creatorType === 'System' ? 'secondary' : 'outline'}>
          {creatorType === 'System' ? 'System' : 'Custom'}
        </Badge>
      );
    },
    header: ({ column }) => (
      <Button variant='ghost' onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}>
        Creator
        <ArrowUpDown className='ml-2 h-4 w-4' />
      </Button>
    ),
  },
  {
    cell: ({ row }) => <ResourceTypeRowActions canManage={canManage} row={row} />,
    id: 'actions',
  },
];
