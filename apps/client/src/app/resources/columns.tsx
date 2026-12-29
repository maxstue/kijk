import type { ResourceSort } from '@kijk/api/resources/types';

import { ResourceMetersButton } from '@/app/resources/meters-button';
import { ResourceTypeRowActions } from '@/app/resources/row-actions';
import { DataTableTitle } from '@/shared/components/data-table';
import type { DataTableColumn } from '@/shared/components/data-table';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { TableSort } from '@/shared/lib/table-query';
import { CreatorTypes } from '@/shared/types/domain';
import type { Resource } from '@/shared/types/domain';

/** Sort orders of the resource table, starting with the name. */
export const resourceSort: TableSort<ResourceSort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Unit', value: 'Unit' },
];

/** Columns of the resource table; `canManage` enables the management actions. */
export const getResourceTypeColumns = (canManage: boolean): Array<DataTableColumn<Resource>> => [
  {
    id: 'name',
    cell: (resource) => (
      <DataTableTitle
        details={resource.creatorType === CreatorTypes.SYSTEM ? `${resource.unit} · Default` : resource.unit}
        icon={<ResourceIcon className='size-5 shrink-0' color={resource.color} name={resource.icon} />}
        title={resource.name}
      />
    ),
    header: 'Resource',
  },
  {
    cell: (resource) => <ResourceMetersButton canManage={canManage} resource={resource} />,
    header: 'Meters',
    id: 'meters',
  },
  {
    cell: (resource) => <ResourceTypeRowActions canManage={canManage} resource={resource} />,
    header: 'Actions',
    id: 'actions',
  },
];
