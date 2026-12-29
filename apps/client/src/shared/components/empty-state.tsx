import { Card, CardContent } from '@kijk/ui/components/card';
import type { LucideIcon } from 'lucide-react';

interface Props {
  description: string;
  icon: LucideIcon;
  title: string;
}

/** Fills the place of a list that has nothing to show, and says what to do next. */
export function EmptyState({ description, icon: Icon, title }: Props) {
  return (
    <Card className='border-dashed'>
      <CardContent className='flex flex-col items-center gap-2 py-12 text-center'>
        <Icon className='text-muted-foreground size-8' />
        <p className='font-medium'>{title}</p>
        <p className='text-muted-foreground text-sm'>{description}</p>
      </CardContent>
    </Card>
  );
}
