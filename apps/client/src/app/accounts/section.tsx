import * as accountsOptions from '@kijk/api/accounts/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@kijk/ui/components/dialog';
import { Landmark } from 'lucide-react';
import { useState } from 'react';

import { accountSort, getAccountColumns } from '@/app/accounts/columns';
import { AccountCreateForm } from '@/app/accounts/create-form';
import { DataTable } from '@/shared/components/data-table';
import { EmptyState } from '@/shared/components/empty-state';
import { PageAddButton } from '@/shared/components/page-header';
import { PageToolbar, PageToolbarActions, PageToolbarControls } from '@/shared/components/page-toolbar';
import { TableControls } from '@/shared/components/table-controls';
import { useActiveSpace, useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { TableControlProps } from '@/shared/lib/table-query';

/**
 * Accounts page: the space's bank accounts with create, update and delete. Members may keep private accounts; shared
 * accounts need finances:configure.
 */
interface Props extends TableControlProps {}

export function AccountsSection({ search, onSearchChange }: Props) {
  const spaceId = useSpaceId();
  const canConfigure = useSpacePermission(SpacePermissions.finances.configure);
  const canRecord = useSpacePermission(SpacePermissions.finances.record);
  const isPersonalSpace = useActiveSpace()?.isPersonal ?? false;
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const canCreate = canConfigure || canRecord;
  const columns = getAccountColumns({ canConfigure, canRecord, isPersonalSpace });

  return (
    <div className='space-y-6'>
      <PageToolbar>
        <PageToolbarControls>
          <TableControls
            search={search}
            searchLabel='Search accounts'
            searchPlaceholder='Search name or IBAN…'
            sort={accountSort}
            onSearchChange={onSearchChange}
          />
        </PageToolbarControls>
        <PageToolbarActions>
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger
              render={
                <PageAddButton
                  disabled={!canCreate}
                  title={canCreate ? undefined : 'Your role in this space does not allow adding accounts'}
                />
              }
            >
              Add account
            </DialogTrigger>
            <DialogContent>
              <div className='max-h-[calc(100vh-5rem)] space-y-6 overflow-y-auto'>
                <DialogHeader>
                  <DialogTitle>Add account</DialogTitle>
                  <DialogDescription>Kijk only stores the last four characters of an IBAN.</DialogDescription>
                </DialogHeader>
                <AccountCreateForm
                  canShare={canConfigure}
                  showVisibility={!isPersonalSpace}
                  onClose={() => setShowCreateDialog(false)}
                />
              </div>
            </DialogContent>
          </Dialog>
        </PageToolbarActions>
      </PageToolbar>
      <DataTable
        columns={columns}
        emptyState={
          <EmptyState
            description={search.search ? 'Try another search.' : 'Add an account to record transactions.'}
            icon={Landmark}
            title={search.search ? 'No matching accounts' : 'No accounts yet'}
          />
        }
        label='Accounts'
        queryOptions={(query) => accountsOptions.listQueryOptions(spaceId, query)}
        search={search}
        sort={accountSort}
        onSearchChange={onSearchChange}
      />
    </div>
  );
}
