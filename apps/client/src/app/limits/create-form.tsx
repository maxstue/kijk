import { zodResolver } from '@hookform/resolvers/zod';
import * as limitsOptions from '@kijk/api/limits/options';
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
import { getRoomLimits } from '@/app/limits/helpers';
import type { CreateLimitValues } from '@/app/limits/schemas';
import { createLimitSchema } from '@/app/limits/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
}

const defaultValues: CreateLimitValues = {
  active: true,
  description: '',
  limit: Number.NaN,
  name: '',
  period: 'Month',
  resourceId: '',
  rooms: [],
};

/** Form to create a limit; it belongs into a dialog. */
export function LimitCreateForm({ onClose }: Props) {
  const spaceId = useSpaceId();
  const { data: meters } = useSuspenseQuery(metersOptions.listQueryOptions(spaceId));
  const { isPending, mutate } = useMutation(limitsOptions.createMutationOptions(spaceId));
  const form = useForm<CreateLimitValues>({ defaultValues, resolver: zodResolver(createLimitSchema) });

  function onSubmit({ rooms, ...values }: CreateLimitValues) {
    mutate(
      { ...values, rooms: getRoomLimits(rooms) },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Limit created');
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
          <ResourceField meters={meters} />
          <PeriodField />
        </div>
        <AmountFields />
        <DescriptionField />
        <ActiveField />
        <LimitSubmitButton isPending={isPending} label='Create limit' />
      </form>
    </Form>
  );
}
