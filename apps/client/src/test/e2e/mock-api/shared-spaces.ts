import type * as Api from '@kijk/api/generated/types';
import { SpacePermissions, SpaceRoleIds } from '@kijk/api/spaces/permissions';
import { HttpResponse, http } from 'msw';

export const newSpaceId = '00000000-0000-4000-8000-000000000101';
export const guestPersonalId = '00000000-0000-4000-8000-000000000102';
export const guest = { id: '00000000-0000-4000-8000-000000000103', name: 'E2E Guest', email: 'guest@example.test' };
const invitationId = '00000000-0000-4000-8000-000000000104';

const roles = [
  { id: SpaceRoleIds.admin, name: 'Admin', permissions: Object.values(SpacePermissions).flatMap(Object.values) },
  {
    id: SpaceRoleIds.member,
    name: 'Member',
    permissions: Object.values(SpacePermissions)
      .flatMap(Object.values)
      .filter(
        (permission) =>
          !permission.startsWith('space:') &&
          !['members:assign-role', 'members:invite', 'members:remove'].includes(permission),
      ),
  },
  {
    id: SpaceRoleIds.viewer,
    name: 'Viewer',
    permissions: Object.values(SpacePermissions)
      .flatMap(Object.values)
      .filter((permission) => permission.endsWith(':view')),
  },
] satisfies [Api.SpaceRoleResponse, Api.SpaceRoleResponse, Api.SpaceRoleResponse];
const [adminRole, memberRole] = roles;

let audience: 'admin' | 'guest' = 'admin';
let space: { name: string; description: string | null } | undefined;
let invitation: Api.SpaceInvitationResponse | undefined;
let guestRole: Api.SpaceRoleResponse | undefined;

export function resetSharedSpaces() {
  audience = 'admin';
  space = undefined;
  invitation = undefined;
  guestRole = undefined;
}

export function asGuest(enabled: boolean) {
  audience = enabled ? 'guest' : 'admin';
}

export function sharedSpacesUser(user: Api.GetMeUserResponse): Api.GetMeUserResponse {
  if (audience === 'guest') {
    user = {
      ...user,
      ...guest,
      authId: 'e2e-mock-guest',
      tag: 2,
      uniqueName: 'E2E Guest#0002',
      spaces: [
        {
          id: guestPersonalId,
          name: 'Personal',
          description: null,
          role: adminRole,
          isDefault: false,
          isPersonal: true,
        },
      ],
    };
  }
  const role = audience === 'admin' ? adminRole : guestRole;
  return space && role
    ? {
        ...user,
        spaces: [...(user.spaces ?? []), { id: newSpaceId, ...space, role, isDefault: false, isPersonal: false }],
      }
    : user;
}

export function sharedAccounts() {
  return [
    {
      id: '00000000-0000-4000-8000-000000000105',
      name: 'Household account',
      ibanLast4: null,
      kind: 'Cash',
      visibility: 'Shared',
    },
    {
      id: '00000000-0000-4000-8000-000000000106',
      name: audience === 'admin' ? 'Admin private account' : 'Guest private account',
      ibanLast4: null,
      kind: 'Cash',
      visibility: 'Private',
    },
  ] satisfies Api.AccountResponse[];
}

const noContent = () => new HttpResponse(null, { status: 204 });
const unavailable = () => HttpResponse.json({ title: 'Invitation unavailable' }, { status: 404 });

export const sharedSpacesHandlers = [
  http.post('*/api/spaces', async ({ request }) => {
    space = (await request.json()) as Api.CreateSpaceRequest;
    return HttpResponse.json({ id: newSpaceId }, { status: 201 });
  }),
  http.get('*/api/spaces/roles', () => HttpResponse.json(roles)),
  http.get(`*/api/spaces/${newSpaceId}/members`, () =>
    HttpResponse.json([
      {
        userId: '00000000-0000-4000-8000-000000000001',
        name: 'E2E User',
        role: adminRole,
        isCurrentUser: audience === 'admin',
      },
      ...(guestRole
        ? [{ userId: guest.id, name: guest.name, role: guestRole, isCurrentUser: audience === 'guest' }]
        : []),
    ]),
  ),
  http.put(`*/api/spaces/${newSpaceId}/members/${guest.id}/role`, async ({ request }) => {
    const { roleId } = (await request.json()) as { roleId: string };
    guestRole = roles.find((role) => role.id === roleId);
    return HttpResponse.json({ userId: guest.id, name: guest.name, role: guestRole, isCurrentUser: false });
  }),
  http.delete(`*/api/spaces/${newSpaceId}/members/${guest.id}`, () => {
    guestRole = undefined;
    return noContent();
  }),
  http.post(`*/api/spaces/${newSpaceId}/leave`, () => {
    if (audience === 'admin') {
      return HttpResponse.json({ title: 'The last admin cannot leave the space.' }, { status: 409 });
    }
    guestRole = undefined;
    return noContent();
  }),
  http.get(`*/api/spaces/${newSpaceId}/invitations`, () => HttpResponse.json(invitation ? [invitation] : [])),
  http.post(`*/api/spaces/${newSpaceId}/invitations`, async ({ request }) => {
    const { uniqueName, email, roleId } = (await request.json()) as Api.CreateSpaceInvitationRequest;
    if (!roleId || (uniqueName !== 'E2E Guest#0002' && email !== guest.email)) {
      return unavailable();
    }
    invitation = {
      id: invitationId,
      inviteeLabel: uniqueName ?? 'gu***@ex***.test',
      roleId,
      roleName: roles.find((role) => role.id === roleId)?.name ?? memberRole.name,
      createdByName: 'E2E User',
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
    };
    return HttpResponse.json(invitation, { status: 201 });
  }),
  http.delete(`*/api/spaces/${newSpaceId}/invitations/${invitationId}`, () => {
    invitation = undefined;
    return noContent();
  }),
  http.get('*/api/users/me/invitations', () => {
    const pending =
      space && invitation && audience === 'guest'
        ? [{ ...invitation, invitedByName: invitation.createdByName, spaceName: space.name, spaceId: newSpaceId }]
        : [];
    return HttpResponse.json(pending);
  }),
  http.post(`*/api/users/me/invitations/${invitationId}/accept`, () => {
    if (audience !== 'guest' || !invitation) {
      return unavailable();
    }
    guestRole = roles.find((role) => role.id === invitation?.roleId);
    invitation = undefined;
    return HttpResponse.json({ spaceId: newSpaceId });
  }),
  http.post(`*/api/users/me/invitations/${invitationId}/decline`, () => {
    if (audience !== 'guest' || !invitation) {
      return unavailable();
    }
    invitation = undefined;
    return noContent();
  }),
];
