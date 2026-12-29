import { zodResolver } from '@hookform/resolvers/zod';
import * as limitsOptions from '@kijk/api/limits/options';
import type { Limit } from '@kijk/api/limits/types';
import * as metersOptions from '@kijk/api/meters/options';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { AmountFields } from '@/app/limits/amount-fields';
import {
  ActiveField,
  DescriptionField,
  NameField,
  PeriodField,
  ResourceField,
  LimitSubmitButton,
} from '@/app/limits/form-fields';
import { getRoomLimits, getRoomValues } from '@/app/limits/helpers';
import type { UpdateLimitValues } from '@/app/limits/schemas';
import { updateLimitSchema } from '@/app/limits/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import type { Meter } from '@/shared/types/domain';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  limit: Limit;
  onClose: () => void;
}

/** Form to change a limit, whose resource is fixed; it belongs into a dialog. */
export function LimitUpdateForm({ limit, onClose }: Props) {
  const spaceId = useSpaceId();
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const { isPending, mutate } = useMutation(limitsOptions.updateMutationOptions(spaceId));
  const form = useForm<UpdateLimitValues>({
    defaultValues: getDefaultValues(limit, meters),
    resolver: zodResolver(updateLimitSchema),
  });

  function onSubmit({ resourceId: _, rooms, ...values }: UpdateLimitValues) {
    mutate(
      { id: limit.id, limit: { ...values, rooms: getRoomLimits(rooms) } },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Limit updated');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='grid gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        <div className='grid gap-4 sm:grid-cols-2'>
          <ResourceField disabled meters={meters} />
          <PeriodField />
        </div>
        <AmountFields />
        <DescriptionField />
        <ActiveField />
        <LimitSubmitButton disabled={!form.formState.isDirty} isPending={isPending} label='Update limit' />
      </form>
    </Form>
  );
}

function getDefaultValues(limit: Limit, meters: Meter[]): UpdateLimitValues {
  return {
    active: limit.active,
    description: limit.description ?? '',
    limit: Number(limit.limit),
    name: limit.name,
    period: limit.period,
    resourceId: limit.resource.id,
    rooms: getRoomValues(meters, limit.resource.id, limit.rooms),
  };
}
