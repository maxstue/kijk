import { DisplayMenu } from '@/shared/components/display-menu';
import { ListSort } from '@/shared/components/list-sort';
import { SearchInput } from '@/shared/components/search-input';
import { toTableSort } from '@/shared/lib/table-query';
import type { TableControlProps, TableSort } from '@/shared/lib/table-query';

interface Props<TSort extends string> extends TableControlProps {
  /** Names the search field for screen readers. */
  searchLabel: string;
  searchPlaceholder: string;
  sort: TableSort<TSort>;
}

/** Search and sort order of a `DataTable` for the page toolbar; changing one starts at the first page again. */
export function TableControls<TSort extends string>({
  search,
  onSearchChange,
  searchLabel,
  searchPlaceholder,
  sort,
}: Props<TSort>) {
  return (
    <>
      <SearchInput
        value={search.search ?? ''}
        aria-label={searchLabel}
        placeholder={searchPlaceholder}
        onSearch={(nextSearch) => onSearchChange({ page: 1, search: nextSearch }, { replace: true })}
      />
      <DisplayMenu>
        <ListSort
          value={toTableSort(sort, search)}
          options={sort}
          // The initial sort stays out of the URL, also on pages whose tabs share one table state.
          onChange={(next) => onSearchChange({ page: 1, sort: next === sort[0].value ? undefined : next })}
        />
      </DisplayMenu>
    </>
  );
}
