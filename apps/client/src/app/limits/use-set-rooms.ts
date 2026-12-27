import { useFormContext } from 'react-hook-form';

import { sumRooms } from '@/app/limits/helpers';
import type { LimitFormValues } from '@/app/limits/schemas';

/** Changes the rooms of the form. The total follows their sum until it is changed to something else. */
export function useSetRooms() {
  const { formState, getValues, setValue } = useFormContext<LimitFormValues>();
  const options = { shouldDirty: true, shouldValidate: formState.isSubmitted };

  return (rooms: LimitFormValues['rooms']) => {
    const { limit, rooms: previousRooms } = getValues();
    setValue('rooms', rooms, options);
    if (Number.isNaN(limit) || limit === sumRooms(previousRooms)) {
      setValue('limit', sumRooms(rooms) || Number.NaN, options);
    }
  };
}
