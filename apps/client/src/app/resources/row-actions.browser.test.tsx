vi.mock('@/shared/hooks/use-active-space', () => ({ useSpaceId: () => 'space' }));
import { TooltipProvider } from '@kijk/ui/components/tooltip';
import { beforeEach, expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import type { Resource } from '@/shared/types/domain';

import { ResourceTypeRowActions } from './row-actions';

const navigate = vi.fn<(options: Record<string, unknown>) => void>();

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('@/app/resources/delete-content', () => ({ ResourceTypeDeleteContent: () => null }));

beforeEach(() => navigate.mockClear());

test('update action navigates to the canonical resource path and preserves search', async () => {
  const resource: Resource = {
    color: '#123456',
    creatorType: 'User',
    icon: 'zap',
    id: 'resource-7',
    name: 'Electricity',
    quantityKey: 'Energy',
    unit: 'kWh',
    unitId: '22222222-2222-4222-8222-222222222222',
    unitName: 'Kilowatt hour',
  };
  const row = { original: resource } as Parameters<typeof ResourceTypeRowActions>[0]['row'];
  const screen = await render(
    <TooltipProvider>
      <ResourceTypeRowActions canManage row={row} />
    </TooltipProvider>,
  );
  await screen.getByRole('button', { name: 'Actions for Electricity' }).click();
  await screen.getByRole('menuitem', { name: 'Edit', exact: true }).click();

  expect(navigate).toHaveBeenCalledWith({
    params: { spaceId: 'space', resourceId: 'resource-7' },
    search: expect.any(Function),
    to: '/$spaceId/consumptions/resources/$resourceId',
  });
  const searchUpdater = navigate.mock.calls[0]?.[0].search as (previous: object) => object;
  const previousSearch = { filter: 'active' };
  expect(searchUpdater(previousSearch)).toBe(previousSearch);
});
