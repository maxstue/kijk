import { setupClerkTestingToken } from '@clerk/testing/playwright';

import { expect, test } from './fixtures';

test('public pages deliver their content before JavaScript runs', async ({ request }) => {
  for (const [path, content] of [
    ['/', 'Understand and plan what you use.'],
    ['/privacy', 'Privacy Policy'],
    ['/privacy?lang=de', 'Datenschutzerklärung'],
    ['/privacy?lang=en', 'Privacy Policy'],
    ['/terms', 'Terms of Service'],
    ['/imprint', 'Imprint'],
  ]) {
    const response = await request.get(path);
    expect(response.status()).toBe(200);
    const headers = response.headers();
    const html = await response.text();
    expect(headers['content-type']).toContain('text/html');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['cache-control']).toBe('no-store');
    const policy = headers['content-security-policy'];
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).not.toContain("'unsafe-inline'");
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1];
    expect(nonce).toBeTruthy();
    expect(html).toContain(`nonce="${nonce}"`);
    expect(html).toContain(content);
  }
  expect((await request.get('/not/a/real/route')).status()).toBe(404);
  expect((await request.get('/health')).status()).toBe(200);
});

test('shows both privacy versions without initializing Clerk', async ({ page, context }) => {
  const clerkRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (
      url.pathname.includes('/npm/@clerk/') ||
      url.hostname.endsWith('.accounts.dev') ||
      url.hostname.startsWith('clerk.')
    ) {
      clerkRequests.push(url.origin);
    }
  });
  await page.goto('/privacy');

  await expect(page).toHaveTitle(/Kijk/);
  const english = page.getByRole('heading', { level: 1, name: 'Privacy Policy' });
  await expect(english).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Technical error reporting' })).toBeVisible();
  await expect(page.getByText(/Automatic deletion is disabled/)).toBeVisible();
  await page.getByRole('link', { name: 'Deutsch' }).click();
  await expect(page).toHaveURL(/\/privacy\?lang=de$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Datenschutzerklärung' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'de');
  await expect(page.getByRole('heading', { name: /Widerspruchsrecht/ })).toBeVisible();
  await expect(page.getByRole('table').getByText('kijk-cookie_consent')).toBeVisible();
  await expect(page.getByRole('heading', { name: /GitHub B\.V\./ })).toBeVisible();
  await expect(page.getByText(/Die automatische Löschung ist deaktiviert/)).toBeVisible();
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(english).toBeVisible();
  expect(clerkRequests).toEqual([]);
  expect((await context.cookies()).map(({ name }) => name).filter((name) => name.startsWith('__client'))).toEqual([]);
});

test('shows the terms of service', async ({ page }) => {
  await page.goto('/terms');

  await expect(page.getByRole('heading', { level: 1, name: 'Terms of Service' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Acceptable use' })).toBeVisible();
});

test('redirects an unauthenticated user from a protected route', async ({ page }) => {
  await setupClerkTestingToken({ page });
  await page.goto('/11111111-1111-4111-8111-111111111111');

  await expect(page).toHaveURL(/\/auth\?from=/);
  await expect(page.getByText('Welcome back', { exact: true })).toBeVisible();
});
