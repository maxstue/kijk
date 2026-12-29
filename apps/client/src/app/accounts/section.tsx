import * as accountsOptions from '@kijk/api/accounts/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { Card, CardContent, CardHeader, CardTitle } from '@kijk/ui/components/card';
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
import { PageAddButton } from '@/shared/components/page-header';
import { PageToolbarActions, PageToolbar } from '@/shared/components/page-toolbar';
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
      <Card className='min-w-32'>
        <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
          <CardTitle className='text-sm font-medium'>Accounts</CardTitle>
          <Landmark className='text-muted-foreground h-4 w-4' />
        </CardHeader>
        <CardContent>
          <div className='mt-2'>
            <DataTable
              search={search}
              onSearchChange={onSearchChange}
              columns={columns}
              queryOptions={(query) => accountsOptions.listQueryOptions(spaceId, query)}
              searchPlaceholder='Search name or IBAN...'
              sort={accountSort}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
