import type { FileDownload } from '@kijk/api/download';
import type { DataExport } from '@kijk/api/users/types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vite-plus/test';
import { render } from 'vitest-browser-react';

import { ExportData } from './export-data';

const { downloadExport, getExport, requestExport, saveDownload } = vi.hoisted(() => ({
  downloadExport: vi.fn<(exportId: string) => Promise<FileDownload>>(),
  getExport: vi.fn<() => Promise<DataExport | null>>(),
  requestExport: vi.fn<() => Promise<DataExport>>(),
  saveDownload: vi.fn<(download: FileDownload) => void>(),
}));

vi.mock('@/shared/utils/download', () => ({ saveDownload }));
vi.mock('@kijk/api/users/requests', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@kijk/api/users/requests')>()),
  downloadExport,
  getExport,
  requestExport,
}));

const exportWith = (status: DataExport['status']): DataExport => ({
  id: 'export',
  status,
  createdAt: '2026-10-01T08:00:00Z',
  expiresAt: '2026-10-08T08:00:00Z',
});

beforeEach(() => {
  vi.resetAllMocks();
});

function renderExportData() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ExportData />
    </QueryClientProvider>,
  );
}

test('requesting an export waits for the background job and then offers the download', async () => {
  const file = { blob: new Blob(['zip']), fileName: 'kijk-export.zip' };
  getExport.mockResolvedValueOnce(null).mockResolvedValue(exportWith('Ready'));
  requestExport.mockResolvedValue(exportWith('Pending'));
  downloadExport.mockResolvedValue(file);
  const screen = await renderExportData();

  // Screen readers only announce changes of a region that was already there.
  await expect.element(screen.getByRole('status')).toBeInTheDocument();
  await screen.getByRole('button', { name: 'Export my data' }).click();
  await expect.element(screen.getByRole('status')).toMatchTextContent(/Your export is being created/);
  await expect.element(screen.getByRole('button', { name: 'Export my data' })).toBeDisabled();

  // The next poll finds the finished export.
  const download = screen.getByRole('button', { name: 'Download' });
  await expect.element(download, { timeout: 5000 }).toBeVisible();
  await expect.element(screen.getByRole('status')).toMatchTextContent(/You can download it until/);
  await download.click();

  await vi.waitFor(() => expect(saveDownload).toHaveBeenCalled());
  expect(saveDownload.mock.calls[0]?.[0]).toBe(file);
  expect(downloadExport).toHaveBeenCalledWith('export');
  expect(requestExport).toHaveBeenCalledOnce();
  await screen.unmount();
});

test('a failed export can be requested again', async () => {
  getExport.mockResolvedValue(exportWith('Failed'));
  requestExport.mockResolvedValue(exportWith('Ready'));
  const screen = await renderExportData();

  await expect.element(screen.getByRole('status')).toMatchTextContent(/The export could not be created/);
  await screen.getByRole('button', { name: 'Export my data' }).click();

  await expect.element(screen.getByRole('button', { name: 'Create a new export' })).toBeVisible();
  await screen.unmount();
});

test('a state that cannot be loaded offers a retry', async () => {
  getExport.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(null);
  const screen = await renderExportData();

  await expect.element(screen.getByRole('alert')).toBeVisible();
  await screen.getByRole('button', { name: 'Try again' }).click();

  await expect.element(screen.getByRole('button', { name: 'Export my data' })).toBeEnabled();
  await screen.unmount();
});
