import type { ListQuery } from '@kijk/api/paging';
import { z } from 'zod';

import type { ListOption } from '@/shared/components/list-sort';

import { listSearchSchema } from './list-search';

/** Rows per page of a `DataTable`. */
export const tablePageSize = 10;

/** The sort orders of a server-side table; the first one is the initial sort. */
export type TableSort<TSort extends string> = readonly [ListOption<TSort>, ...Array<ListOption<TSort>>];

/** URL state of a server-side table: page, search and the sort order. */
export const tableSearchSchema = listSearchSchema.extend({
  sort: z.string().max(100).optional().catch(undefined),
});

/** URL state of a server-side table; routes pass it to `DataTable` unchanged. */
export type TableSearch = z.infer<typeof tableSearchSchema>;

/** A table controlled through its route's URL state. */
export interface TableControlProps {
  search: Partial<TableSearch>;
  onSearchChange: (change: Partial<TableSearch>, options?: { replace?: boolean }) => void;
}

/** The sort order of the URL state; unsupported ones fall back to the table's initial sort. */
export function toTableSort<TSort extends string>(options: TableSort<TSort>, { sort }: Partial<TableSearch>): TSort {
  return (options.find((option) => option.value === sort) ?? options[0]).value;
}

/**
 * Builds the list query of the URL state. Route loaders call it with their search params to prefetch the same page
 * under the same query key as the table.
 */
export function toTableQuery<TSort extends string>(
  options: TableSort<TSort>,
  search: Partial<TableSearch> = {},
): ListQuery<TSort> {
  return {
    page: search.page ?? 1,
    pageSize: tablePageSize,
    search: search.search || undefined,
    sort: toTableSort(options, search),
  };
}

/** URL values a table starts with; `stripSearchParams` leaves them out of the URL. */
export function tableSearchDefaults(options: TableSort<string>): Required<TableSearch> {
  return { page: 1, search: '', sort: options[0].value };
}
