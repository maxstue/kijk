import * as categoriesOptions from '@kijk/api/categories/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Tags } from 'lucide-react';

import { categorySort, getCategoryColumns } from '@/app/categories/columns';
import { DataTable } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { TableControlProps } from '@/shared/lib/table-query';

/** Categories page: default and custom categories, with create, update and delete for the custom ones. */
interface Props extends TableControlProps {}

export function CategoriesSection({ search, onSearchChange }: Props) {
  const spaceId = useSpaceId();
  const canConfigure = useSpacePermission(SpacePermissions.finances.configure);
  const columns = getCategoryColumns(canConfigure);

  return (
    <div className='space-y-6'>
      <p className='text-muted-foreground text-sm'>
        Default categories are available to every space; add your own on top.
      </p>
      <DataTable
        columns={columns}
        emptyState={
          <EmptyState
            description={search.search ? 'Try another search.' : 'Add a category for your transactions and budgets.'}
            icon={Tags}
            title={search.search ? 'No matching categories' : 'No categories yet'}
          />
        }
        label='Categories'
        queryOptions={(query) => categoriesOptions.listQueryOptions(spaceId, query)}
        search={search}
        sort={categorySort}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
