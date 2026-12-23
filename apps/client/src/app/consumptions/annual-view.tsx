import type { Consumption } from '@/shared/types/domain';

import { AnnualSummaryTable } from './annual-summary-table';
import { createAnnualResourceSummaries } from './helpers';

interface Props {
  consumptions: Consumption[];
}

/** Year view: one expandable row per resource with its yearly total and entries. */
export function ConsumptionAnnualView({ consumptions }: Props) {
  return <AnnualSummaryTable summaries={createAnnualResourceSummaries(consumptions)} />;
}
