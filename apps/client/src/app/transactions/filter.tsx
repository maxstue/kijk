import * as categoriesOptions from '@kijk/api/categories/options';
import { useSuspenseQuery } from '@tanstack/react-query';
import { CircleDashed, Tags } from 'lucide-react';

import { FilterMenu } from '@/shared/components/filter-menu';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';

/** Stands for the transactions without a category among the options. */
const uncategorizedOption = 'uncategorized';

interface CategoryFilter {
  categoryIds?: string[];
  uncategorized?: boolean;
}

interface Props {
  /** Shows only transactions of these categories; none means all. */
  categoryIds: string[];
  /** Shows only transactions without a category, instead of those of the categories. */
  uncategorized: boolean;
  onChange: (filter: CategoryFilter) => void;
}

/** Filter of the transaction list. */
export function TransactionFilter({ categoryIds, onChange, uncategorized }: Props) {
  const spaceId = useSpaceId();
  const {
    data: { items: categories },
  } = useSuspenseQuery(categoriesOptions.listQueryOptions(spaceId));

  function handleChange(values: string[]) {
    // Uncategorized and categories exclude each other, so the latest choice wins.
    if (!uncategorized && values.includes(uncategorizedOption)) {
      onChange({ categoryIds: undefined, uncategorized: true });
      return;
    }
    const ids = values.filter((value) => value !== uncategorizedOption);
    onChange({ categoryIds: ids.length > 0 ? ids : undefined, uncategorized: undefined });
  }

  return (
    <FilterMenu
      filters={[
        {
          icon: Tags,
          label: 'Category',
          multiple: true,
          options: [
            { icon: <CircleDashed />, label: 'Uncategorized', value: uncategorizedOption },
            ...categories.map(({ color, icon, id, name }) => ({
              icon: <ResourceIcon color={color} name={icon} />,
              label: name,
              value: id,
            })),
          ],
          value: uncategorized ? [uncategorizedOption] : categoryIds,
          onChange: handleChange,
        },
      ]}
    />
  );
}
