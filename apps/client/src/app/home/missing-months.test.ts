import { expect, test } from 'vite-plus/test';

import type { Consumption, Meter } from '@/shared/types/domain';

import { findMissingMonths } from './missing-months';

const today = new Date(2026, 11, 27);

const meter = (id: string, options: Partial<Meter> = {}): Meter => ({
  id,
  isArchived: false,
  name: null,
  resourceId: id,
  room: null,
  ...options,
});
const entries = ({ id, name, resourceId, room }: Meter, ...days: string[]) =>
  days.map(
    (day) =>
      ({
        calculatedConsumption: 0,
        date: `${day}T00:00:00Z`,
        meter: { id, name, room },
        resource: { id: resourceId, name: resourceId },
      }) as Consumption,
  );
const find = (consumptions: Consumption[], ...meters: Meter[]) =>
  findMissingMonths(consumptions, meters, today).map(({ meters: missing, month, year }) => [
    `${year}-${month}`,
    ...missing.map(({ label }) => label),
  ]);

test('lists past months after the latest entry with their meters, latest first', () => {
  const [water, gas, power] = [meter('Water'), meter('Gas'), meter('Power')];
  const consumptions = [
    ...entries(water, '2026-08-31', '2026-09-30'),
    ...entries(gas, '2026-10-31'),
    // The running month is not over yet, so an entry in the last one is enough.
    ...entries(power, '2026-11-30'),
  ];
  expect(find(consumptions, water, gas, power)).toEqual([
    ['2026-11', 'Gas', 'Water'],
    ['2026-10', 'Water'],
  ]);
});

test('ignores gaps before a later entry, archived meters and meters without entries', () => {
  const [water, gas, oil] = [meter('Water'), meter('Gas', { isArchived: true }), meter('Oil')];
  const consumptions = [...entries(water, '2026-07-31', '2026-08-31', '2026-11-30'), ...entries(gas, '2026-01-31')];
  expect(find(consumptions, water, gas, oil)).toEqual([]);
});

test('names the meter when the resource has several active ones', () => {
  const kitchen = meter('kitchen', { name: 'Cold', resourceId: 'Water', room: 'Kitchen' });
  const bathroom = meter('bathroom', { name: 'Cold', resourceId: 'Water', room: 'Bathroom' });
  const old = meter('old', { isArchived: true, resourceId: 'Gas' });
  const gas = meter('gas', { name: 'New', resourceId: 'Gas' });
  const consumptions = [kitchen, bathroom, old, gas].flatMap((item) => entries(item, '2026-10-31'));
  expect(find(consumptions, kitchen, bathroom, old, gas)).toEqual([
    ['2026-11', 'Gas', 'Water (Bathroom · Cold)', 'Water (Kitchen · Cold)'],
  ]);
});

test('a meter that is recorded less often is only missing when its next entry is due', () => {
  const [heating, pellets, water] = [meter('Heating'), meter('Pellets'), meter('Water')];
  const consumptions = [
    ...entries(heating, '2024-12-31', '2025-12-31'),
    ...entries(pellets, '2026-02-10', '2026-05-12', '2026-08-11'),
    // A single forgotten month does not change the usual interval.
    ...entries(water, '2026-05-31', '2026-06-30', '2026-08-31', '2026-09-30', '2026-10-31'),
  ];
  expect(find(consumptions, heating, pellets, water)).toEqual([['2026-11', 'Pellets', 'Water']]);
});

test('continues across the turn of the year', () => {
  const water = meter('Water');
  const missing = findMissingMonths(entries(water, '2026-11-30'), [water], new Date(2027, 1, 1));
  expect(missing.map(({ month, year }) => [year, month])).toEqual([
    [2027, 1],
    [2026, 12],
  ]);
});
