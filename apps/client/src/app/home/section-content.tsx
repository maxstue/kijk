import { Alert, AlertDescription, AlertTitle } from '@kijk/ui/components/alert';
import { Button } from '@kijk/ui/components/button';
import { CardContent } from '@kijk/ui/components/card';
import { Skeleton } from '@kijk/ui/components/skeleton';
import { cn } from 'cn';
import type { ReactNode } from 'react';

interface DashboardSectionContentProps {
  pending: boolean;
  error: boolean;
  retry: () => void;
  children: ReactNode;
  size?: 'overview' | 'list' | 'table' | 'finance';
}
/** Shared loading/error policy. Callers compose Card headers and actions directly. */
export function DashboardSectionContent({
  pending,
  error,
  retry,
  children,
  size = 'overview',
}: DashboardSectionContentProps) {
  const contentHeights = { finance: 'min-h-28', list: 'min-h-0', table: 'min-h-0', overview: 'min-h-[300px]' };
  const skeletonHeights = { finance: undefined, list: 'h-48', overview: 'h-56', table: 'h-24' };
  let content: ReactNode = children;
  if (pending) {
    content = (
      <div key='loading' className='flex flex-col gap-5'>
        <output className='sr-only'>Loading…</output>
        <div className='grid grid-cols-3 gap-4'>
          {[0, 1, 2].map((index) => (
            <div key={index} className='flex flex-col gap-2'>
              <Skeleton className='h-4 w-16' />
              <Skeleton className='h-8 w-20' />
            </div>
          ))}
        </div>
        {skeletonHeights[size] ? <Skeleton className={cn('w-full', skeletonHeights[size])} /> : null}
      </div>
    );
  } else if (error) {
    content = (
      <Alert variant='destructive'>
        <AlertTitle>Could not load this section.</AlertTitle>
        <AlertDescription>
          <Button variant='outline' size='sm' onClick={retry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <CardContent className={contentHeights[size]}>
      <div className='flex min-w-0 flex-col gap-5'>{content}</div>
    </CardContent>
  );
}
