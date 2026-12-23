import type { Consumption } from '@/shared/types/domain';

/** A resource's consumptions of a year with their total. */
export interface AnnualResourceSummary {
  entries: Consumption[];
  entryCount: number;
  resource: Consumption['resource'];
  totalValue: number;
}

interface PendingAnnualResourceSummary extends Omit<AnnualResourceSummary, 'totalValue'> {
  recordedConsumption: number;
}

/** Groups consumptions by resource, sorts each group newest first and sums the calculated consumption. */
export function createAnnualResourceSummaries(consumptions: Consumption[]): AnnualResourceSummary[] {
  const summaries = new Map<string, PendingAnnualResourceSummary>();

  for (const consumption of consumptions) {
    const existing = summaries.get(consumption.resource.id);
    const calculatedConsumption = Number(consumption.calculatedConsumption);

    if (existing) {
      existing.entries.push(consumption);
      existing.entryCount += 1;
      existing.recordedConsumption += Number.isFinite(calculatedConsumption) ? calculatedConsumption : 0;
      continue;
    }

    summaries.set(consumption.resource.id, {
      entries: [consumption],
      entryCount: 1,
      recordedConsumption: Number.isFinite(calculatedConsumption) ? calculatedConsumption : 0,
      resource: consumption.resource,
    });
  }

  return [...summaries.values()]
    .map((summary) => {
      const entries = summary.entries.toSorted((left, right) => right.date.localeCompare(left.date));
      // Readings of several meters have no common value; the total is their consumption then.
      const hasOneMeter = entries.every((entry) => entry.meter.id === entries[0].meter.id);
      const latestReadingEntry = hasOneMeter
        ? entries.find((entry) => entry.calculatedMeterReading != null)
        : undefined;
      const numericMeterReading = Number(latestReadingEntry?.calculatedMeterReading);
      const latestMeterReading = Number.isFinite(numericMeterReading) ? numericMeterReading : undefined;

      const { recordedConsumption, ...resourceSummary } = summary;

      return {
        ...resourceSummary,
        entries,
        totalValue: latestMeterReading ?? recordedConsumption,
      } satisfies AnnualResourceSummary;
    })
    .sort((left, right) => left.resource.name.localeCompare(right.resource.name));
}
