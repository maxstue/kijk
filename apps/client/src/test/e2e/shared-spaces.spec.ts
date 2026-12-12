import { clerk, setupClerkTestingToken } from '@clerk/testing/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { appOrigin, mockApiOrigin } from './mock-api/config';
import { guest, guestPersonalId, newSpaceId } from './mock-api/shared-spaces';

const name = 'Shared Home';
const settings = `/settings/spaces/${newSpaceId}`;
const accounts = `/${newSpaceId}/finances/accounts`;

async function actAs(request: APIRequestContext, enabled: boolean) {
  const response = await request.post(`${mockApiOrigin}/__e2e/guest`, { data: { enabled } });
  expect(response.status()).toBe(204);
}

async function authenticate(page: Page) {
  const emailAddress = process.env.E2E_CLERK_USER_EMAIL;
  if (!emailAddress) {
    throw new Error('E2E_CLERK_USER_EMAIL must contain the email address of a Clerk test user.');
  }
  await setupClerkTestingToken({ page });
  await page.goto('/auth');
  await clerk.signIn({ emailAddress, page });
}

async function createSpace(page: Page) {
  await authenticate(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'E2E Space', exact: true }).click();
  await page.getByRole('menuitem', { name: 'Create space' }).click();
  await page.getByRole('textbox', { name: 'Space name' }).fill(name);
  await page.getByRole('button', { name: 'Create space' }).click();
  await expect(page).toHaveURL((url) => url.pathname === `/${newSpaceId}`);
}

async function invite(page: Page, recipient: string) {
  await page.goto(`${settings}/members`);
  await page.getByRole('button', { name: 'Invite', exact: true }).click();
  await page.getByRole('textbox', { name: 'Unique name or e-mail address' }).fill(recipient);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
}

test('creates a shared space and manages invitations, roles and membership through the BFF', async ({
  browser,
  page,
  request,
  upstreamRequests,
}) => {
  test.setTimeout(120_000);
  await createSpace(page);

  await page.goto(accounts);
  await expect(page.getByText('Household account', { exact: true })).toBeVisible();
  await expect(page.getByText('Admin private account', { exact: true })).toBeVisible();
  await expect(page.getByText('Guest private account', { exact: true })).toHaveCount(0);

  await invite(page, 'E2E Guest#0002');
  // Clerk checks the browser sessions; the fake upstream supplies two separate Kijk accounts.
  const guestContext = await browser.newContext({ baseURL: appOrigin });
  const guestPage = await guestContext.newPage();
  try {
    await actAs(request, true);
    await authenticate(guestPage);
    await guestPage.goto('/');
    await guestPage.getByRole('button', { name: 'Inbox, 1 pending invitation' }).click();
    await guestPage.getByRole('button', { name: `Join ${name}` }).click();
    await expect(guestPage).toHaveURL((url) => url.pathname === `/${newSpaceId}`);
    await guestPage.goto(accounts);
    await expect(guestPage.getByText('Household account', { exact: true })).toBeVisible();
    await expect(guestPage.getByText('Guest private account', { exact: true })).toBeVisible();
    await expect(guestPage.getByText('Admin private account', { exact: true })).toHaveCount(0);

    await actAs(request, false);
    await page.goto(`${settings}/members`);
    const role = page.getByRole('combobox', { name: `Role of ${guest.name}` });
    await role.click();
    await page.getByRole('option', { name: 'Viewer', exact: true }).click();
    await expect(role).toHaveText('Viewer');
    await page.getByRole('button', { name: `Remove ${guest.name}` }).click();
    await page.getByRole('button', { name: 'Remove member', exact: true }).click();
    await expect(role).toHaveCount(0);

    await actAs(request, true);
    await guestPage.goto(`${settings}/general`);
    await expect(guestPage.getByText('This space is not available to your account.')).toBeVisible();
    await actAs(request, false);

    await invite(page, guest.email);
    await actAs(request, true);
    await guestPage.goto('/');
    await guestPage.getByRole('button', { name: 'Search...' }).click();
    await guestPage.getByPlaceholder('Search...').fill('/inbox');
    await guestPage.getByRole('option', { name: 'Inbox' }).click();
    await expect(guestPage).toHaveURL((url) => url.pathname === '/inbox');
    await guestPage.getByRole('button', { name: `Decline invitation to ${name}` }).click();
    await expect(guestPage.getByText('No invitations', { exact: true })).toBeVisible();

    await actAs(request, false);
    await invite(page, guest.email);
    await page.getByRole('button', { name: 'Revoke invitation for gu***@ex***.test' }).click();
    await expect(page.getByText('No pending invitations.', { exact: true })).toBeVisible();
    await actAs(request, true);
    await guestPage.goto('/inbox');
    await expect(guestPage.getByText('No invitations', { exact: true })).toBeVisible();

    await actAs(request, false);
    await invite(page, guest.email);
    await actAs(request, true);
    await guestPage.goto('/inbox');
    await guestPage.getByRole('button', { name: `Join ${name}` }).click();
    await expect(guestPage).toHaveURL((url) => url.pathname === `/${newSpaceId}`);
    await guestPage.goto(`${settings}/general`);
    await guestPage.getByRole('button', { name: 'Leave space', exact: true }).click();
    await guestPage.getByRole('alertdialog').getByRole('button', { name: 'Leave space', exact: true }).click();
    await expect(guestPage).toHaveURL((url) => url.pathname === `/${guestPersonalId}`);

    const requests = await upstreamRequests();
    expect(
      requests
        .filter(({ method, path }) => method === 'POST' && path.startsWith('/api/users/me/invitations/'))
        .map(({ path }) => path.split('/').at(-1)),
    ).toEqual(['accept', 'decline', 'accept']);
  } finally {
    await guestContext.close();
  }
});

test('signing out with an invitation pending protects the inbox and keeps the invitation', async ({
  browser,
  page,
  request,
  upstreamRequests,
}) => {
  test.setTimeout(60_000);
  await createSpace(page);
  await invite(page, guest.email);

  // Sign in independently so this test can end its own Clerk session without invalidating the shared fixture.
  const guestContext = await browser.newContext({ baseURL: appOrigin });
  const guestPage = await guestContext.newPage();
  try {
    await actAs(request, true);
    await authenticate(guestPage);
    await guestPage.goto('/inbox');
    await expect(guestPage.getByRole('button', { name: `Join ${name}` })).toBeVisible();
    const accountMenu = guestPage.getByRole('button', { name: 'kijk', exact: true });
    await expect(accountMenu).toBeVisible();
    await accountMenu.click();
    await guestPage.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(guestPage.getByText('Welcome back', { exact: true })).toBeVisible();
    await guestPage.goto('/inbox');
    await expect(guestPage).toHaveURL(/\/auth\?from=/);
    expect(
      (await upstreamRequests()).filter(
        ({ method, path }) => method === 'POST' && path.startsWith('/api/users/me/invitations/'),
      ),
    ).toEqual([]);

    await actAs(request, false);
    await page.goto(`${settings}/members`);
    await expect(page.getByRole('button', { name: 'Revoke invitation for gu***@ex***.test' })).toBeVisible();
  } finally {
    await guestContext.close();
  }
});
