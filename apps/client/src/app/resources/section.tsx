import * as resourcesOptions from '@kijk/api/resources/options';
import { SpacePermissions, hasSpacePermission } from '@kijk/api/spaces/permissions';
import * as usersOptions from '@kijk/api/users/options';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { useQuery } from '@tanstack/react-query';
import { HousePlug } from 'lucide-react';
import { useState } from 'react';

import { getResourceTypeColumns, resourceSort } from '@/app/resources/columns';
import { ResourceTypeCreateForm } from '@/app/resources/create-form';
import { DataTable } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { PageAddButton } from '@/shared/components/page-header';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from '@/shared/components/page-toolbar';
import { TableControls } from '@/shared/components/table-controls';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { TableControlProps } from '@/shared/lib/table-query';

/** Resources page: the resource table and the create dialog. */
interface Props extends TableControlProps {}

export function ResourceTypesSection({ search, onSearchChange }: Props) {
  const spaceId = useSpaceId();
  const [showDialog, setShowDialog] = useState(false);
  const { data: currentAccount } = useQuery(usersOptions.meQueryOptions());
  const activeSpace = currentAccount?.user?.spaces?.find((space) => space.id === spaceId);
  const canManage = hasSpacePermission(activeSpace, SpacePermissions.resources.configure);
  const columns = getResourceTypeColumns(canManage);

  const handleClose = () => setShowDialog(false);

  return (
    <div className='space-y-6'>
      <PageToolbar>
        <PageToolbarControls>
          <TableControls
            search={search}
            searchLabel='Search resources'
            searchPlaceholder='Search name or unit…'
            sort={resourceSort}
            onSearchChange={onSearchChange}
          />
        </PageToolbarControls>
        <PageToolbarActions>
          <Dialog open={showDialog} onOpenChange={setShowDialog}>
            <DialogTrigger
              render={
                <PageAddButton
                  disabled={!canManage}
                  title={canManage ? undefined : 'Your role in this space does not allow managing resources'}
                />
              }
            >
              Add resource
            </DialogTrigger>
            <DialogContent>
              <div className='max-h-[calc(100vh-5rem)] space-y-6 overflow-y-auto'>
                <DialogHeader>
                  <DialogTitle>Create Resource</DialogTitle>
                  <DialogDescription>Create a new resource type.</DialogDescription>
                </DialogHeader>
                <ResourceTypeCreateForm onClose={handleClose} />
              </div>
            </DialogContent>
          </Dialog>
        </PageToolbarActions>
      </PageToolbar>
      <DataTable
        columns={columns}
        emptyState={
          <EmptyState
            description={search.search ? 'Try another search.' : 'Add a resource to record its consumption.'}
            icon={HousePlug}
            title={search.search ? 'No matching resources' : 'No resources yet'}
          />
        }
        label='Resources'
        queryOptions={(query) => resourcesOptions.listQueryOptions(spaceId, query)}
        search={search}
        sort={resourceSort}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
