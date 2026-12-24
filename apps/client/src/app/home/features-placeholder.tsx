import * as usersOptions from '@kijk/api/users/options';
import { Card, CardHeader, CardTitle } from '@kijk/ui/components/card';
import { useQuery } from '@tanstack/react-query';

import { DashboardSectionContent } from './section-content';

interface Props {
  title: string;
}

/** Stands in for the finance sections until it is known whether finances are switched on. */
export function FeaturesPlaceholder({ title }: Props) {
  const features = useQuery(usersOptions.featuresQueryOptions());
  return (
    <Card role='region' aria-label={title} aria-busy={false} className='min-w-0 gap-4 shadow-xs'>
      <CardHeader className='min-h-16'>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <DashboardSectionContent
        size='finance'
        pending={features.isPending}
        error={features.isError}
        retry={() => void features.refetch()}
      >
        {null}
      </DashboardSectionContent>
    </Card>
  );
}
