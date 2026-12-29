import type { Account, AccountSort } from '@kijk/api/accounts/types';

import { AccountRowActions } from '@/app/accounts/row-actions';
import type { AccountPermissions } from '@/app/accounts/types';
import { DataTableTitle } from '@/shared/components/data-table';
import type { DataTableColumn } from '@/shared/components/data-table';
import { PrivateBadge } from '@/shared/components/visibility-select';
import type { TableSort } from '@/shared/lib/table-query';

/** Sort orders of the account table, starting with the name. */
export const accountSort: TableSort<AccountSort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Kind', value: 'Kind' },
];

/** Columns of the account table; `permissions` decide which management actions are enabled. */
export const getAccountColumns = (permissions: AccountPermissions): Array<DataTableColumn<Account>> => [
  {
    id: 'name',
    cell: (account) => (
      <DataTableTitle
        badge={account.visibility === 'Private' && !permissions.isPersonalSpace && <PrivateBadge />}
        details={account.ibanLast4 ? `${account.kind} · …${account.ibanLast4}` : account.kind}
        title={account.name}
      />
    ),
    header: 'Account',
  },
  {
    cell: (account) => <AccountRowActions permissions={permissions} account={account} />,
    header: 'Actions',
    id: 'actions',
  },
];
