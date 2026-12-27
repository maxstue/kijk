import { HousePlug } from 'lucide-react';

import { FilterMenu } from '@/shared/components/filter-menu';
import { ResourceIcon } from '@/shared/components/resource-icon';
import type { Consumption } from '@/shared/types/domain';

interface Props {
  /** Shows only consumption of this resource; all when missing. */
  resourceId?: string;
  resources: Array<Consumption['resource']>;
  onResourceIdChange: (resourceId: string | undefined) => void;
}

/** Filter of the consumption overview; a single resource needs none. */
export function ConsumptionFilter({ onResourceIdChange, resourceId, resources }: Props) {
  if (resources.length < 2) {
    return null;
  }

  return (
    <FilterMenu
      filters={[
        {
          icon: HousePlug,
          label: 'Resource',
          options: resources.map(({ color, icon, id, name }) => ({
            icon: <ResourceIcon color={color} name={icon} />,
            label: name,
            value: id,
          })),
          value: resourceId,
          onChange: onResourceIdChange,
        },
      ]}
    />
  );
}
