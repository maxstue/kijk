import type { ImportsQuery } from '@kijk/api/imports/types';

import { DisplayMenu } from '@/shared/components/display-menu';
import { ListSort } from '@/shared/components/list-sort';

import { importSortOrders } from './constants';

const sortOrderKeys = Object.keys(importSortOrders) as Array<keyof typeof importSortOrders>;

interface Props {
  query: ImportsQuery;
  onQueryChange: (query: ImportsQuery) => void;
}

/** Display menu of the import history with its sort order. */
export function ImportSortMenu({ query, onQueryChange }: Props) {
  const sortOrder =
    sortOrderKeys.find(
      (key) => importSortOrders[key].sort === query.sort && importSortOrders[key].descending === query.descending,
    ) ?? 'newest';

  return (
    <DisplayMenu>
      <ListSort
        value={sortOrder}
        options={sortOrderKeys.map((value) => ({ value, label: importSortOrders[value].label }))}
        onChange={(value) => {
          const { sort, descending } = importSortOrders[value];
          onQueryChange({ ...query, sort, descending, page: 1 });
        }}
      />
    </DisplayMenu>
  );
}
