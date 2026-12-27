import { zodResolver } from '@hookform/resolvers/zod';
import * as limitsOptions from '@kijk/api/limits/options';
import type { Limit } from '@kijk/api/limits/types';
import * as metersOptions from '@kijk/api/meters/options';
import { SpacePermissions } from '@kijk/api/spaces/permissions';
import { useMutation, useSuspenseQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { getRoomValues } from '@/app/limits/helpers';
import type { LimitFormValues } from '@/app/limits/schemas';
import { limitSchema } from '@/app/limits/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import type { Meter } from '@/shared/types/domain';

import { AmountFields } from './amount-fields';
import { NameField, ResourceField, PeriodField, DescriptionField, ActiveField, SubmitButton } from './form-fields';

interface Props {
  initialData?: Limit;
  onClose: () => void;
}

const createDefaultValues: LimitFormValues = {
  active: true,
  description: '',
  limit: Number.NaN,
  name: '',
  period: 'Month',
  resourceId: '',
  rooms: [],
};

/** Form to create a limit, or to edit `initialData` when given. */
export function LimitForm({ initialData, onClose }: Props) {
  const spaceId = useSpaceId();
  const canPlan = useSpacePermission(SpacePermissions.limits.plan);
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const createMutation = useMutation(limitsOptions.createMutationOptions(spaceId));
  const updateMutation = useMutation(limitsOptions.updateMutationOptions(spaceId));
  const isPending = createMutation.isPending || updateMutation.isPending;
  const form = useForm<LimitFormValues>({
    defaultValues: initialData ? getUpdateDefaultValues(initialData, meters) : createDefaultValues,
    resolver: zodResolver(limitSchema),
  });

  function onSubmit(values: LimitFormValues) {
    if (!canPlan) {
      return;
    }
    const data = {
      ...values,
      rooms: values.rooms.flatMap(({ limit, room }) => (limit === null ? [] : [{ limit, room }])),
    };
    const onError = (error: Error) => toast.error(error.name, { description: error.message });
    const onSuccess = () => {
      toast.success(initialData ? 'Limit updated' : 'Limit created');
      onClose();
    };

    if (initialData) {
      const { resourceId: _, ...limit } = data;
      updateMutation.mutate({ id: initialData.id, limit }, { onError, onSuccess });
      return;
    }

    createMutation.mutate(data, { onError, onSuccess });
  }

  return (
    <Form {...form}>
      <form className='grid gap-4' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <NameField />
        <div className='grid gap-4 sm:grid-cols-2'>
          <ResourceField disabled={Boolean(initialData)} meters={meters} />
          <PeriodField />
        </div>
        <AmountFields />
        <DescriptionField />
        <ActiveField />
        <SubmitButton isEditing={Boolean(initialData)} isPending={isPending} />
      </form>
    </Form>
  );
}

function getUpdateDefaultValues(initialData: Limit, meters: Meter[]): LimitFormValues {
  return {
    active: initialData.active,
    description: initialData.description ?? '',
    limit: Number(initialData.limit),
    name: initialData.name,
    period: initialData.period,
    resourceId: initialData.resource.id,
    rooms: getRoomValues(meters, initialData.resource.id, initialData.rooms),
  };
}
