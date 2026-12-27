import * as categoriesOptions from '@kijk/api/categories/options';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Tags } from 'lucide-react';

import { FilterMenu } from '@/shared/components/filter-menu';
import { ResourceIcon } from '@/shared/components/resource-icon';
import { useSpaceId } from '@/shared/hooks/use-active-space';

interface Props {
  /** Shows only transactions of these categories; none means all. */
  categoryIds: string[];
  onCategoryIdsChange: (categoryIds: string[]) => void;
}

/** Filter of the transaction list. */
export function TransactionFilter({ categoryIds, onCategoryIdsChange }: Props) {
  const spaceId = useSpaceId();
  const {
    data: { items: categories },
  } = useSuspenseQuery(categoriesOptions.listQueryOptions(spaceId));

  return (
    <FilterMenu
      filters={[
        {
          icon: Tags,
          label: 'Category',
          multiple: true,
          options: categories.map(({ color, icon, id, name }) => ({
            icon: <ResourceIcon color={color} name={icon} />,
            label: name,
            value: id,
          })),
          value: categoryIds,
          onChange: onCategoryIdsChange,
        },
      ]}
    />
  );
}
