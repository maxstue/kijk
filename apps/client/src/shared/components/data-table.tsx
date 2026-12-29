'use no memo';

// 'use no memo' until the react compiler/table bug is fixed https://github.com/TanStack/table/issues/5567
import type { ListQuery } from '@kijk/api/paging';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import type { QueryKey, UseQueryOptions } from '@tanstack/react-query';
import { flexRender, useTable } from '@tanstack/react-table';
import type { ColumnDef, RowData } from '@tanstack/react-table';
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { ListPagination } from '@/shared/components/list-pagination';
import { LoadingError } from '@/shared/components/loading-error';
import { dataTableFeatures } from '@/shared/lib/table-features';
import type { DataTableFeatures } from '@/shared/lib/table-features';
import { toTableQuery } from '@/shared/lib/table-query';
import type { TableSort, TableControlProps } from '@/shared/lib/table-query';

/** Rows while the first page loads; stable, so the table does not rebuild its row model every render. */
const noRows: never[] = [];

/** The part of an API list page the table reads. */
interface TablePage<TData> {
  items: TData[];
  page: number | string;
  pageSize: number | string;
  totalCount: number | string;
}

interface Props<
  TData extends RowData,
  TSort extends string,
  TPage extends TablePage<TData>,
  TKey extends QueryKey,
> extends TableControlProps {
  columns: Array<ColumnDef<DataTableFeatures, TData>>;
  /** Replaces the table when there are no rows. */
  emptyState: ReactNode;
  /** Names the table for screen readers. */
  label: string;
  /** Builds the list query of one page; the API searches, sorts and pages the rows. */
  queryOptions: (query: ListQuery<TSort>) => UseQueryOptions<TPage, Error, TPage, TKey>;
  sort: TableSort<TSort>;
}

/**
 * Server-side table with pagination (10 rows per page); `TableControls` in the page toolbar search and sort it. Search,
 * sort and page go to the list endpoint together, and the shown page stays visible while the next one loads. Paging
 * starts from the page the API served, which can be lower than the requested one after rows were deleted.
 */
export function DataTable<
  TData extends RowData,
  TSort extends string,
  TPage extends TablePage<TData>,
  TKey extends QueryKey,
>({ columns, emptyState, label, queryOptions, sort, search, onSearchChange }: Props<TData, TSort, TPage, TKey>) {
  const { data, isError, isFetching, isPending, isPlaceholderData, refetch } = useQuery(
    queryOptions(toTableQuery(sort, search)),
  );
  const table = useTable({ columns, data: data?.items ?? noRows, features: dataTableFeatures });

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      {isPending && <output>Loading…</output>}
      {isError && <LoadingError message='The rows could not be loaded.' onRetry={() => void refetch()} />}
      {data && data.items.length === 0 && emptyState}
      {data && data.items.length > 0 && (
        <div
          aria-busy={isPlaceholderData}
          className={cn('min-w-0 rounded-xl border transition-opacity', isPlaceholderData && 'opacity-60')}
        >
          <Table aria-label={label}>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className={cn('px-2 first:pl-4 last:pr-4 sm:px-4', header.id === 'actions' && 'text-right')}
                    >
                      <span className={cn(header.id === 'actions' && 'max-sm:sr-only')}>
                        {header.isPlaceholder
                          ? undefined
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </span>
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getAllCells().map((cell, index) => (
                    <TableCell
                      key={cell.id}
                      className={cn(
                        'px-2 py-3 first:pl-4 last:pr-4 sm:px-4',
                        // The first column takes the free width and truncates, so a row always fits on a phone.
                        index === 0 && 'w-full max-w-0',
                        cell.column.id === 'actions' && 'text-right',
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {data && Number(data.totalCount) > 0 && (
        <ListPagination
          page={data.page}
          pageSize={data.pageSize}
          totalCount={data.totalCount}
          isFetching={isFetching}
          onPageChange={(page) => onSearchChange({ page })}
        />
      )}
    </div>
  );
}

interface DataTableTitleProps {
  /** Marks beside the title, such as a badge. */
  badge?: ReactNode;
  /** The second line. */
  details: string;
  icon?: ReactNode;
  title: string;
}

/** First cell of a row: what it is, and its details in a second line. */
export function DataTableTitle({ badge, details, icon, title }: DataTableTitleProps) {
  return (
    <div className='flex min-w-0 items-center gap-3'>
      {icon}
      <div className='flex min-w-0 flex-col gap-0.5'>
        <div className='flex min-w-0 items-center gap-2'>
          <span className='truncate font-medium' title={title}>
            {title}
          </span>
          {badge}
        </div>
        <span className='text-muted-foreground truncate text-xs'>{details}</span>
      </div>
    </div>
  );
}
