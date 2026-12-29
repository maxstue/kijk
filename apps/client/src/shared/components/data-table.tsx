import type { ListQuery } from '@kijk/api/paging';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@kijk/ui/components/table';
import { useQuery } from '@tanstack/react-query';
import type { QueryKey, UseQueryOptions } from '@tanstack/react-query';
import { cn } from 'cn';
import type { ReactNode } from 'react';

import { ListPagination } from '@/shared/components/list-pagination';
import { LoadingError } from '@/shared/components/loading-error';
import { toTableQuery } from '@/shared/lib/table-query';
import type { TableSort, TableControlProps } from '@/shared/lib/table-query';

/** A column of a `DataTable`; the column `actions` holds the menu of a row. */
export interface DataTableColumn<TItem> {
  cell: (item: TItem) => ReactNode;
  header: string;
  id: string;
}

/** The part of an API list page the table reads. */
interface TablePage<TItem> {
  items: TItem[];
  page: number | string;
  pageSize: number | string;
  totalCount: number | string;
}

interface Props<
  TItem extends { id: string },
  TSort extends string,
  TPage extends TablePage<TItem>,
  TKey extends QueryKey,
> extends TableControlProps {
  columns: Array<DataTableColumn<TItem>>;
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
  TItem extends { id: string },
  TSort extends string,
  TPage extends TablePage<TItem>,
  TKey extends QueryKey,
>({ columns, emptyState, label, queryOptions, sort, search, onSearchChange }: Props<TItem, TSort, TPage, TKey>) {
  const { data, isError, isFetching, isPlaceholderData, refetch } = useQuery(queryOptions(toTableQuery(sort, search)));
  const items = data?.items ?? [];
  // An empty previous page says nothing about the one that loads.
  const page = isPlaceholderData && items.length === 0 ? undefined : data;

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      {!page && !isError && <output>Loading…</output>}
      {isError && <LoadingError message='The rows could not be loaded.' onRetry={() => void refetch()} />}
      {page && items.length === 0 && emptyState}
      {items.length > 0 && (
        <div
          aria-busy={isPlaceholderData}
          className={cn('min-w-0 rounded-xl border transition-opacity', isPlaceholderData && 'opacity-60')}
        >
          <Table aria-label={label}>
            <TableHeader>
              <TableRow>
                {columns.map(({ header, id }) => (
                  <TableHead
                    key={id}
                    className={cn('px-2 first:pl-4 last:pr-4 sm:px-4', id === 'actions' && 'text-right')}
                  >
                    <span className={cn(id === 'actions' && 'max-sm:sr-only')}>{header}</span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  {columns.map(({ cell, id }, index) => (
                    <TableCell
                      key={id}
                      className={cn(
                        'px-2 py-3 first:pl-4 last:pr-4 sm:px-4',
                        // The first column takes the free width and truncates, so a row always fits on a phone.
                        index === 0 && 'w-full max-w-0',
                        id === 'actions' && 'text-right',
                      )}
                    >
                      {cell(item)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {page && (
        <ListPagination
          page={page.page}
          pageSize={page.pageSize}
          totalCount={page.totalCount}
          isFetching={isFetching}
          onPageChange={(nextPage) => onSearchChange({ page: nextPage })}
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
