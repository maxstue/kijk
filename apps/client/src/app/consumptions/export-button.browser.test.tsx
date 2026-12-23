import * as consumptionsApi from '@kijk/api/consumptions/requests';
import { type FileDownload } from '@kijk/api/consumptions/requests';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import { beforeEach, expect, onTestFinished, test, vi } from 'vite-plus/test';

import { useSpacePermission } from '@/shared/hooks/use-space-permission';
import { render as renderInSpace } from '@/test/render-space';

import { ConsumptionExportButton } from './export-button';
import { ConsumptionExportMenuItem } from './export-menu-item';
import { ConsumptionMoreActions } from './more-actions';

vi.mock('@/shared/hooks/use-space-permission', () => ({
  useSpacePermission: vi.fn<() => boolean>(() => true),
}));

vi.mock('@kijk/api/consumptions/requests', { spy: true });

vi.mock('sonner', { spy: true });

async function render(ui: ReactNode) {
  const client = new QueryClient();
  const screen = await renderInSpace(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  onTestFinished(async () => {
    await screen.unmount();
    client.clear();
  });
  return screen;
}

const exportSingle = vi.mocked(consumptionsApi.exportCsv);
const exportMonth = vi.mocked(consumptionsApi.exportMonth);
const downloadClick = vi.fn<() => void>();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useSpacePermission).mockReturnValue(true);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:consumption-export');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(downloadClick);
});

test('downloads a single consumption through the API', async () => {
  exportSingle.mockResolvedValue({ blob: new Blob(['csv']), fileName: 'consumption.csv' });
  const screen = await render(<ConsumptionExportButton consumptionId='consumption-42' />);

  await screen.getByRole('button', { name: 'Export consumption' }).click();

  expect(exportSingle).toHaveBeenCalledWith('space', 'consumption-42');
});

test('downloads the selected month through the API', async () => {
  exportMonth.mockResolvedValue({ blob: new Blob(['csv']), fileName: 'consumptions-2026-09.csv' });
  const screen = await render(<MonthMenu />);

  await screen.getByRole('button', { name: 'More actions' }).click();
  await screen.getByRole('menuitem', { name: 'Export month as CSV' }).click();

  expect(exportMonth).toHaveBeenCalledWith('space', 2026, 'september');
});

test('disables the actions of the menu and the single export without permission', async () => {
  vi.mocked(useSpacePermission).mockReturnValue(false);
  const screen = await render(
    <>
      <ConsumptionExportButton consumptionId='consumption-42' />
      <MonthMenu />
    </>,
  );
  await expect.element(screen.getByRole('button', { name: 'Export consumption', exact: true })).toBeDisabled();
  await screen.getByRole('button', { name: 'More actions' }).click();
  for (const name of ['Add consumption', 'Import CSV', 'Export month as CSV']) {
    await expect.element(screen.getByRole('menuitem', { name })).toHaveAttribute('aria-disabled', 'true');
  }
  expect(exportSingle).not.toHaveBeenCalled();
  expect(exportMonth).not.toHaveBeenCalled();
});

test('blocks duplicate exports while pending and allows retry after an error', async () => {
  const pending = Promise.withResolvers<FileDownload>();
  exportSingle.mockReturnValueOnce(pending.promise);
  const screen = await render(<ConsumptionExportButton consumptionId='consumption-42' />);
  const button = screen.getByRole('button', { name: 'Export consumption' });
  await button.click();
  await expect.element(button).toBeDisabled();
  expect(exportSingle).toHaveBeenCalledTimes(1);

  pending.reject(new Error('Download unavailable'));
  await expect.element(button).toBeEnabled();
  expect(toast.error).toHaveBeenCalledWith('Export failed', { description: 'Download unavailable' });

  exportSingle.mockResolvedValueOnce({ blob: new Blob(['csv']), fileName: 'consumption.csv' });
  await button.click();
  await vi.waitFor(() => expect(downloadClick).toHaveBeenCalledTimes(1));
  await expect.element(button).toBeEnabled();
});

function MonthMenu() {
  return (
    <ConsumptionMoreActions consumptions={[]}>
      <ConsumptionExportMenuItem month='september' year={2026} />
    </ConsumptionMoreActions>
  );
}
