import * as consumptionsOptions from '@kijk/api/consumptions/options';
import * as metersOptions from '@kijk/api/meters/options';
import * as resourcesOptions from '@kijk/api/resources/options';
import type { QueryClient } from '@tanstack/react-query';

/** Loads the data of the readings form. Its rows are built once from this data, so an outdated cache is not enough. */
export function loadReadingsForm(queryClient: QueryClient, spaceId: string) {
  return Promise.all([
    queryClient.query(consumptionsOptions.listQueryOptions(spaceId)),
    queryClient.query(metersOptions.listQueryOptions(spaceId)),
    queryClient.query(resourcesOptions.listQueryOptions(spaceId)),
  ]);
}
