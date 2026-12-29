import { zodResolver } from '@hookform/resolvers/zod';
import * as categoriesOptions from '@kijk/api/categories/options';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';

import { customCategoryIcon } from '@/app/categories/constants';
import { ColorField, KindField, NameField, SubmitButton } from '@/app/categories/form-fields';
import type { CategoryFormValues } from '@/app/categories/schemas';
import { categorySchema } from '@/app/categories/schemas';
import { Form } from '@/shared/components/form';
import { useSpaceId } from '@/shared/hooks/use-active-space';
import { showErrorToast } from '@/shared/utils/error-toast';

interface Props {
  onClose: () => void;
}

/** Form to add a custom category; it belongs into a dialog. */
export function CategoryCreateForm({ onClose }: Props) {
  const { isPending, mutate } = useMutation(categoriesOptions.createMutationOptions(useSpaceId()));
  const form = useForm<CategoryFormValues>({
    defaultValues: { color: '#64748b', kind: 'Expense', name: '' },
    resolver: zodResolver(categorySchema),
  });

  function onSubmit(values: CategoryFormValues) {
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
        <SubmitButton isPending={isPending} label='Add' />
      </form>
    </Form>
  );
}
