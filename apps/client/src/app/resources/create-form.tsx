import { zodResolver } from '@hookform/resolvers/zod';
import * as resourcesOptions from '@kijk/api/resources/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import {
  ResourceColorField,
  ResourceIconField,
  ResourceNameField,
  ResourceUnitField,
} from '@/app/resources/form-fields';
import { Form, FormField } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

import { createResourceSchema } from './schemas';
import type { CreateResourceValues } from './schemas';

interface Props {
  onClose?: () => void;
}

/** Form to create a custom resource. */
export function ResourceTypeCreateForm({ onClose }: Props) {
  const spaceId = useSpaceId();
  const { isPending, mutate } = useMutation(resourcesOptions.createMutationOptions(spaceId));

  const form = useForm({
    defaultValues: {
      color: '#000000',
      icon: 'circle',
      name: '',
      unitId: '',
    },
    resolver: zodResolver(createResourceSchema),
  });

  function onSubmit(data: CreateResourceValues) {
    mutate(data, {
      onError: showErrorToast,
      onSuccess() {
        toast.success('Successfully created');
        onClose?.();
      },
    });
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <FormField control={form.control} name='name' render={(props) => <ResourceNameField {...props} />} />
        <FormField control={form.control} name='unitId' render={(props) => <ResourceUnitField {...props} />} />
        <FormField control={form.control} name='color' render={(props) => <ResourceColorField {...props} />} />
        <FormField control={form.control} name='icon' render={(props) => <ResourceIconField {...props} />} />
        <SubmitButton className='mt-6' isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
