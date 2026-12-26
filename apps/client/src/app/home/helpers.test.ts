import { expect, test } from 'vite-plus/test';

import type { Consumption, Meter } from '@/shared/types/domain';

import { findMissingMeters } from './helpers';

test.each([
  { name: 'no entry last month', months: ['2026-10'], isMissing: true },
  { name: 'an entry last month', months: ['2026-11'], isMissing: false },
  { name: 'an entry last month after a gap', months: ['2026-07', '2026-08', '2026-11'], isMissing: false },
  { name: 'only an entry this month', months: ['2026-12'], isMissing: false },
  { name: 'no entries at all', months: [], isMissing: false },
  { name: 'an archived meter', months: ['2026-10'], isArchived: true, isMissing: false },
  { name: 'a yearly meter before its next entry', months: ['2024-12', '2025-12'], isMissing: false },
  { name: 'a yearly meter after its next entry', months: ['2024-11', '2025-11'], isMissing: true },
  { name: 'a single forgotten month before', months: ['2026-06', '2026-08', '2026-09', '2026-10'], isMissing: true },
])('$name: missing is $isMissing', ({ isArchived = false, isMissing, months }) => {
  const meter = { id: 'water', isArchived } as Meter;
  const consumptions = months.map(
    (month) => ({ date: `${month}-28T00:00:00Z`, meter: { id: 'water' } }) as Consumption,
  );
  expect(findMissingMeters(consumptions, [meter], new Date(2026, 11, 27))).toEqual(isMissing ? [meter] : []);
});
