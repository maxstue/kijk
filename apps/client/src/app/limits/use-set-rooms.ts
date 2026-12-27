import { useFormContext } from 'react-hook-form';

import { sumRooms } from '@/app/limits/helpers';
import type { LimitFormValues } from '@/app/limits/schemas';

/** Changes the rooms of the form. A new limit is prefilled with their sum until its total is entered by hand. */
export function useSetRooms() {
  const { formState, setValue } = useFormContext<LimitFormValues>();
  const { defaultValues, dirtyFields, isSubmitted } = formState;
  const isPrefilled = Number.isNaN(defaultValues?.limit) && !dirtyFields.limit;

  return (rooms: LimitFormValues['rooms']) => {
    setValue('rooms', rooms, { shouldDirty: true, shouldValidate: isSubmitted });
    if (isPrefilled) {
      setValue('limit', sumRooms(rooms) || Number.NaN, { shouldValidate: isSubmitted });
    }
  };
}
