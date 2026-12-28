import type * as Api from '@kijk/api/generated/types';
import type { Months } from '@kijk/api/months';

/** A recorded consumption. */
export type Consumption = Api.ConsumptionResponse;

/** What a new or edited entry of a meter is compared with. */
export type ConsumptionReference = Api.ConsumptionReferenceResponse;

/** A limit that saving entries made reached, with the period in which that happened. */
export type ReachedLimit = Api.ReachedLimitResponse;

/** The result of a CSV import; nothing was saved when `errorCount` is greater than zero. */
export type ConsumptionImportResult = Api.ConsumptionImportResponse;

/** Form data of a consumption. */
export interface ConsumptionData {
  date: Date;
  /** Defaults to the name of the resource. */
  name?: string;
  resourceId: string;
  /** Only needed when the resource has several active meters. */
  meterId?: string;
  value: number | string;
  valueType?: Api.MeterReadingValueTypes;
  startsNewMeterSegment?: boolean;
  /** Explains the entry; an empty text removes it. */
  description?: string;
}

/** Variables of the mutation that records the readings of several meters. */
export interface RecordReadingsData extends Pick<Api.RecordReadingsRequest, 'readings'> {
  date: Date;
}

/** Variables of the update-consumption mutation. */
export interface UpdateConsumptionData {
  consumption: Partial<ConsumptionData>;
  id: string;
}

/** Variables of the delete-consumption mutation; year/month identify the cached lists to refresh. */
export interface DeleteConsumptionData {
  id: string;
  month?: Months;
  year?: number;
}
