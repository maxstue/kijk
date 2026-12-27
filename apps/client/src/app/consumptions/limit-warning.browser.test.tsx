import { TooltipProvider } from '@kijk/ui/components/tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import type { PropsWithChildren } from 'react';
import { expect, test } from 'vite-plus/test';

import type { Meter } from '@/shared/types/domain';
import { listPage } from '@/test/list-page';
import { worker } from '@/test/mocks/browser';
import { render } from '@/test/render-space';

import { LimitWarning } from './limit-warning';

interface TestProvidersProps extends PropsWithChildren {}

const resourceId = '72f1314f-af24-4b88-83a5-94fcaed7e4a7';

const limitWithExceededRoom = {
  active: true,
  actualValue: 130,
  description: null,
  id: '0cab1db3-080c-4fd9-bb6d-cbe48422dcf0',
  isExceeded: false,
  lastOccurrence: '2026-09-06T12:00:00Z',
  history: [],
  limit: 200,
  name: 'Monthly electricity',
  period: 'Month',
  periodEnd: '2026-10-01T00:00:00Z',
  periodStart: '2026-09-01T00:00:00Z',
  remainingValue: 70,
  resource: { color: '#123456', id: resourceId, name: 'Electricity', unit: 'kWh' },
  rooms: [
    {
      actualValue: 125,
      history: [],
      isExceeded: true,
      lastOccurrence: '2026-09-06T12:00:00Z',
      limit: 100,
      remainingValue: 0,
      room: 'Bathroom',
      utilizationPercentage: 125,
    },
  ],
  utilizationPercentage: 65,
};

test('does not render a warning when no active limit is exceeded', async () => {
  const screen = await renderWarning();

  await expect.element(screen.getByRole('img', { name: 'Limit(s) exceeded' })).not.toBeInTheDocument();
});

test('renders exceeded limits returned by the API', async () => {
  worker.use(
    http.get('http://localhost:5000/api/spaces/space/limits', () =>
      HttpResponse.json(listPage([limitWithExceededRoom])),
    ),
  );
  const screen = await renderWarning();

  const warning = screen.getByRole('img', { name: 'Limit(s) exceeded' });
  await expect.element(warning).toBeVisible();
  await warning.hover();
  await expect
    .element(screen.getByText(/Monthly electricity: 125 of 100 kWh used in Bathroom this month\./))
    .toBeVisible();
});

test('warns only about limits that cover the room of the meter', async () => {
  worker.use(
    http.get('http://localhost:5000/api/spaces/space/limits', () =>
      HttpResponse.json(listPage([limitWithExceededRoom])),
    ),
  );
  const kitchen = await renderWarning({ room: 'Kitchen' });
  await expect.element(kitchen.getByText('Entry')).toBeVisible();
  await expect.element(kitchen.getByRole('img', { name: 'Limit(s) exceeded' })).not.toBeInTheDocument();
  await kitchen.unmount();

  const bathroom = await renderWarning({ room: 'bathroom' });
  await expect.element(bathroom.getByRole('img', { name: 'Limit(s) exceeded' })).toBeVisible();
});

function renderWarning(meter?: Pick<Meter, 'room'>) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  function TestProviders({ children }: TestProvidersProps) {
    return (
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delay={0}>{children}</TooltipProvider>
      </QueryClientProvider>
    );
  }

  return render(
    <>
      <LimitWarning meter={meter} resourceId={resourceId} />
      <p>Entry</p>
    </>,
    { wrapper: TestProviders },
  );
}
