import type { Account, AccountSort } from '@kijk/api/accounts/types';
import type { ColumnDef } from '@tanstack/react-table';

import { AccountRowActions } from '@/app/accounts/row-actions';
import type { AccountPermissions } from '@/app/accounts/types';
import { DataTableTitle } from '@/shared/components/data-table';
import { PrivateBadge } from '@/shared/components/visibility-select';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import type { TableSort } from '@/shared/lib/table-query';

/** Sort orders of the account table, starting with the name. */
export const accountSort: TableSort<AccountSort> = [
  { label: 'Name', value: 'Name' },
  { label: 'Kind', value: 'Kind' },
];

/** Columns of the account table; `permissions` decide which management actions are enabled. */
export const getAccountColumns = (permissions: AccountPermissions): Array<ColumnDef<DataTableFeatures, Account>> => [
  {
    accessorKey: 'name',
    cell: ({ row: { original } }) => (
      <DataTableTitle
        badge={original.visibility === 'Private' && !permissions.isPersonalSpace && <PrivateBadge />}
        details={original.ibanLast4 ? `${original.kind} · …${original.ibanLast4}` : original.kind}
        title={original.name}
      />
    ),
    header: 'Account',
  },
  {
    cell: ({ row }) => <AccountRowActions permissions={permissions} row={row} />,
    header: 'Actions',
    id: 'actions',
  },
];
