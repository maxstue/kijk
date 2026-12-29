import { zodResolver } from '@hookform/resolvers/zod';
import * as categoriesOptions from '@kijk/api/categories/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { customCategoryIcon } from '@/app/categories/constants';
import { ColorField, KindField, NameField } from '@/app/categories/form-fields';
import type { CreateCategoryValues } from '@/app/categories/schemas';
import { createCategorySchema } from '@/app/categories/schemas';
import { Form } from '@/shared/components/form';
import { SubmitButton } from '@/shared/components/submit-button';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
}

/** Form to add a custom category; it belongs into a dialog. */
export function CategoryCreateForm({ onClose }: Props) {
  const { isPending, mutate } = useMutation(categoriesOptions.createMutationOptions(useSpaceId()));
  const form = useForm<CreateCategoryValues>({
    defaultValues: { color: '#64748b', kind: 'Expense', name: '' },
    resolver: zodResolver(createCategorySchema),
  });

  function onSubmit(values: CreateCategoryValues) {
    mutate(
      { ...values, icon: customCategoryIcon },
      {
        onError: showErrorToast,
        onSuccess: () => {
          toast.success('Category created');
          onClose();
        },
      },
    );
  }

  return (
    <Form {...form}>
      <form className='flex flex-col gap-4' noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <NameField />
        <KindField />
        <ColorField />
        <SubmitButton className='mt-6' isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
