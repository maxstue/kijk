import type { Limit } from '@kijk/api/limits/types';
import { MONTHS } from '@kijk/api/months';

import { getEntryMonth } from '@/app/consumptions/helpers';
import type { Consumption } from '@/shared/types/domain';
import { getMeterLabel, getRoomKey } from '@/shared/utils/meters';

/** A resource, room or meter of the year table. */
export interface YearColumn {
  /** Relative change from the previous year; `undefined` when there is nothing to compare with. */
  change?: number;
  /** Entries per month, January first. */
  entries: Consumption[][];
  id: string;
  label: string;
  /** The meter of the column; missing for totals and resources. */
  meterId?: string;
  /** Consumption per month, January first; `undefined` for months without entries. */
  months: Array<number | undefined>;
  resource: Consumption['resource'];
  /** Keys of the rooms of which the column shows all consumption; `null` stands for the whole resource. */
  scopes: Array<string | null>;
  total: number;
}

/** A column before it is known whether it sums up a resource or room. */
type UnscopedColumn = Omit<YearColumn, 'scopes'>;

/** Consumption of a year by month. */
export interface YearTable {
  /** Whether the columns are the meters of one resource, the totals of their rooms and the overall total. */
  byMeter: boolean;
  columns: YearColumn[];
}

/**
 * Creates the year table: one column per resource. When all entries belong to the same resource, it has one column per
 * meter instead, a total for each room with several meters, and the overall total.
 */
export function createYearTable(consumptions: Consumption[], previousYear: Consumption[]): YearTable {
  const resources = createColumns(
    consumptions,
    previousYear,
    (item) => item.resource.id,
    (item) => item.resource.name,
  ).map((column) => ({ ...column, scopes: getScopes(column.entries.flat()) }));
  if (resources.length !== 1) {
    return { byMeter: false, columns: resources };
  }

  // Other resources can have meters in the same rooms.
  const previousOfResource = previousYear.filter((item) => item.resource.id === resources[0].id);
  const meters = createColumns(
    consumptions,
    previousOfResource,
    (item) => item.meter.id,
    (item) => getMeterLabel(item.meter),
  );
  return meters.length > 1
    ? {
        byMeter: true,
        columns: [...addRoomTotals(meters, consumptions, previousOfResource), { ...resources[0], label: 'Total' }],
      }
    : { byMeter: false, columns: resources };
}

/** Adds the total of every room behind its meters; a single meter or room needs none. */
function addRoomTotals(
  meters: UnscopedColumn[],
  consumptions: Consumption[],
  previousYear: Consumption[],
): YearColumn[] {
  const inRoom = (item: Consumption) => Boolean(item.meter.room);
  const totals = createColumns(
    consumptions.filter(inRoom),
    previousYear.filter(inRoom),
    (item) => `room-${getRoomKey(item.meter.room)}`,
    (item) => `${item.meter.room} · Total`,
  );
  const byRoom = Map.groupBy(meters, ({ entries }) => getRoomKey(entries.flat()[0].meter.room));

  // The meters are sorted by their label, which starts with the room.
  return [...byRoom].flatMap(([room, columns]) => {
    const isWholeRoom = room !== null && columns.length === 1;
    const items = columns.map((column) => ({
      ...column,
      meterId: column.id,
      scopes: isWholeRoom ? [room] : [],
    }));
    const total = totals.find(({ id }) => id === `room-${room}`);
    return total && items.length > 1 && byRoom.size > 1 ? [...items, { ...total, scopes: [room] }] : items;
  });
}

/** Whether the column sums up a resource or room, instead of showing one meter among others. */
export function isTotal({ scopes }: YearColumn) {
  return scopes.length > 0;
}

/** Whether the year table of the entries shows single meters next to totals. */
export function hasSingleMeters(consumptions: Consumption[]) {
  return !createYearTable(consumptions, []).columns.every(isTotal);
}

/** The strictest active monthly limit that the column reached in the month, as evaluated by the API. */
export function findReachedLimit(column: YearColumn, limits: Limit[], year: number, monthIndex: number) {
  const month = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  return limits
    .filter(
      (limit) =>
        limit.active &&
        limit.period === 'Month' &&
        limit.resource.id === column.resource.id &&
        column.scopes.includes(getRoomKey(limit.room)) &&
        limit.history.some(({ isExceeded, periodStart }) => isExceeded && periodStart.startsWith(month)),
    )
    .toSorted((left, right) => Number(left.limit) - Number(right.limit))
    .at(0);
}

function createColumns(
  consumptions: Consumption[],
  previousYear: Consumption[],
  getId: (consumption: Consumption) => string,
  getLabel: (consumption: Consumption) => string,
): UnscopedColumn[] {
  const previousById = Map.groupBy(previousYear, getId);
  return [...Map.groupBy(consumptions, getId)]
    .map(([id, items]) => {
      const entries = groupByMonth(items);
      const months = entries.map(sumEntries);
      return {
        change: getChange(months, groupByMonth(previousById.get(id) ?? []).map(sumEntries)),
        entries,
        id,
        label: getLabel(items[0]),
        months,
        resource: items[0].resource,
        total: sum(months),
      };
    })
    .toSorted((left, right) => left.label.localeCompare(right.label));
}

/** Scopes of all entries of a resource; they also stand for a room when there is no other one. */
function getScopes(items: Consumption[]) {
  const rooms = [...new Set(items.map(({ meter }) => getRoomKey(meter.room)))];
  return rooms.length === 1 && rooms[0] !== null ? [null, rooms[0]] : [null];
}

function groupByMonth(consumptions: Consumption[]) {
  const byMonth = Map.groupBy(consumptions, getEntryMonth);
  return MONTHS.map((_, index) => byMonth.get(index + 1) ?? []);
}

/** Consumption of the entries; `undefined` without entries, which is not the same as none consumed. */
function sumEntries(entries: Consumption[]) {
  return entries.length === 0
    ? undefined
    : entries.reduce((total, item) => total + Number(item.calculatedConsumption), 0);
}

/**
 * Compares the period both years cover: from the first consumption of the previous year to the last month both have
 * reached. Months without entries in between stay included, because the next reading contains their consumption.
 */
function getChange(months: YearColumn['months'], previousMonths: YearColumn['months']) {
  const start = previousMonths.findIndex(Boolean);
  const end = Math.min(getLastMonth(months), getLastMonth(previousMonths)) + 1;
  if (start === -1 || start >= end) {
    return undefined;
  }

  const previousTotal = sum(previousMonths.slice(start, end));
  return previousTotal === 0 ? undefined : sum(months.slice(start, end)) / previousTotal - 1;
}

function getLastMonth(months: YearColumn['months']) {
  return months.findLastIndex((value) => value !== undefined);
}

function sum(values: YearColumn['months']) {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}
