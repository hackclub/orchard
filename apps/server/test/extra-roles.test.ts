import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { OrganizationRole } from '@prisma/client';
import { testPrismaClient } from './support/test-database';
import { AuthorizationService } from '../src/auth/authorization.service';
import { requestAuthStorage } from '../src/auth/request-context';
import { OrganizationsService } from '../src/organizations/organizations.service';
import { IdentityMappingService } from '../src/sso/identity-mapping.service';

const prisma = testPrismaClient();
const ROLE = 'security_manager';

let org = '';
let provider: any;
let users: string[] = [];
let revoked: string[] = [];
let signedOut: string[] = [];
let audits: any[] = [];
let orgs: any;
let mapping: IdentityMappingService;
let members: Record<string, { id: string; userId: string }> = {};

async function addMember(name: string, role: OrganizationRole, extraRoles: string[] = []) {
  const user = await prisma.user.create({
    data: { email: `${name}-${randomUUID()}@roles.test`, username: `${name}-${randomUUID()}` }
  });
  users.push(user.id);
  members[name] = await prisma.organizationMember.create({
    data: {
      organizationId: org,
      userId: user.id,
      role,
      extraRoles: { create: extraRoles.map((extra) => ({ role: extra })) }
    }
  });
}

async function cleanup() {
  if (org) await prisma.organization.delete({ where: { id: org } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  org = '';
  users = [];
}

beforeEach(async () => {
  await cleanup();
  revoked = [];
  signedOut = [];
  audits = [];
  members = {};
  org = (
    await prisma.organization.create({ data: { name: 'Roles', slug: `roles-${randomUUID()}` } })
  ).id;
  provider = await prisma.identityProvider.create({
    data: { organizationId: org, slug: `idp-${randomUUID()}`, name: 'IdP', protocol: 'oidc' }
  });
  await addMember('owner', 'owner');
  await addMember('admin', 'admin');
  await addMember('manager', 'member', [ROLE]);
  await addMember('peer', 'member', [ROLE]);
  await addMember('member', 'member');
  await addMember('guest', 'guest');

  const audit = { log: async (entry: any) => audits.push(entry) } as any;
  const cache = {
    revoked: (_org: string, user: string) => revoked.push(user),
    invalidateInternalUserId: () => {}
  } as any;
  orgs = Object.create(OrganizationsService.prototype);
  Object.assign(orgs, {
    logger: { warn() {} },
    prisma,
    audit,
    membershipCache: cache,
    authz: new AuthorizationService(prisma, {} as any),
    tailscale: { cleanupDeployment: async () => {} },
    usersService: {
      findOrCreateByClerkId: async (id: string) => prisma.user.findUnique({ where: { id } })
    }
  });
  mapping = new IdentityMappingService(
    prisma,
    audit,
    {
      revokeSignInSessions: async ({ userIds }: any) => {
        signedOut.push(...userIds);
        return userIds.length;
      }
    } as any,
    cache,
    orgs
  );
});

after(async () => {
  await cleanup();
  await prisma.$disconnect();
});

const as = <T>(name: string, run: (actorId: string) => Promise<T>) =>
  requestAuthStorage.run({ browserSession: true, sessionId: 'session' }, () =>
    run(members[name].userId)
  );

const held = async (name: string) =>
  (
    await prisma.organizationMemberExtraRole.findMany({ where: { memberId: members[name].id } })
  ).map((row) => row.role);

const setRoles = (actor: string, target: string, roles: unknown) =>
  as(actor, (id) => orgs.setMemberExtraRoles(org, members[target].id, roles, id));

const disable = (actor: string, target: string) =>
  as(actor, (id) => orgs.removeMemberFromOrganization(org, members[target].id, id));

const signIn = async (name: string, groups: string[]) => {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: members[name].userId } });
  const ctx = await mapping.prepare(provider, { groups }, user.id);
  assert.equal(ctx.allowed, true);
  await mapping.apply(provider, user, ctx);
};

const setRules = (rules: { value: string; role: string }[]) =>
  mapping.replaceExtraRoleRules(provider, org, { rules }, { userId: members.owner.userId });

test('only an owner can hand out or take back the role', async () => {
  for (const actor of ['admin', 'manager', 'member', 'guest']) {
    await assert.rejects(setRoles(actor, 'member', [ROLE]), ForbiddenException, actor);
    await assert.rejects(setRoles(actor, 'manager', []), ForbiddenException, actor);
    await assert.rejects(setRoles(actor, actor, [ROLE]), ForbiddenException, `${actor} to self`);
  }
  await setRoles('owner', 'member', [ROLE]);
  assert.deepEqual(await held('member'), [ROLE]);
  await setRoles('owner', 'member', []);
  assert.deepEqual(await held('member'), []);
  assert.deepEqual(revoked, [members.member.userId], 'taking it back closes open streams');
  assert.deepEqual(
    audits.map((entry) => [entry.action, entry.metadata.added, entry.metadata.removed]),
    [
      ['org.member.extra_roles_changed', [ROLE], []],
      ['org.member.extra_roles_changed', [], [ROLE]]
    ]
  );
});

test('the role is refused for guests, admins, owners, turned-off members and unknown names', async () => {
  for (const target of ['guest', 'admin', 'owner']) {
    await assert.rejects(setRoles('owner', target, [ROLE]), BadRequestException, target);
  }
  for (const roles of [['owner'], ['made_up'], ROLE, null, [ROLE, 1]]) {
    await assert.rejects(setRoles('owner', 'member', roles), BadRequestException);
  }
  await disable('owner', 'member');
  await assert.rejects(setRoles('owner', 'member', [ROLE]), BadRequestException);
});

test('a member of another organization cannot be reached through this one', async () => {
  const other = await prisma.organization.create({
    data: { name: 'Other', slug: `roles-${randomUUID()}` }
  });
  try {
    const foreign = await prisma.organizationMember.create({
      data: { organizationId: other.id, userId: members.member.userId, role: 'member' }
    });
    await assert.rejects(
      as('owner', (id) => orgs.setMemberExtraRoles(org, foreign.id, [ROLE], id)),
      /not found/
    );
    await assert.rejects(
      as('manager', (id) => orgs.removeMemberFromOrganization(org, foreign.id, id)),
      /not found/
    );
  } finally {
    await prisma.organization.delete({ where: { id: other.id } });
  }
});

test('a security manager can turn off members and guests, never anyone above or beside them', async () => {
  for (const target of ['admin', 'peer', 'manager']) {
    await assert.rejects(disable('manager', target), ForbiddenException, target);
  }
  await assert.rejects(disable('manager', 'owner'), BadRequestException);
  await assert.rejects(disable('member', 'guest'), ForbiddenException);
  for (const target of ['member', 'guest']) await disable('manager', target);
  const off = await prisma.organizationMember.findMany({
    where: { organizationId: org, status: 'disabled' }
  });
  assert.deepEqual(off.map((m) => m.id).sort(), [members.member.id, members.guest.id].sort());
  await assert.rejects(
    as('manager', (id) => orgs.enableMember(org, members.member.id, id)),
    ForbiddenException
  );
});

test('the role does not survive being turned off, or a change of org role', async () => {
  await disable('owner', 'manager');
  await as('owner', (id) => orgs.enableMember(org, members.manager.id, id));
  assert.deepEqual(await held('manager'), []);

  for (const role of ['admin', 'member'] as const) {
    await as('owner', (id) => orgs.updateMemberRole(org, members.peer.id, role, id));
    assert.deepEqual(await held('peer'), []);
  }
});

test('a group grants the role at sign-in and leaving the group takes it away', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  await signIn('member', ['security', 'eng']);
  assert.deepEqual(await held('member'), [ROLE]);
  await assert.rejects(setRoles('owner', 'member', []), /identity provider/);
  await signIn('member', ['eng']);
  assert.deepEqual(await held('member'), []);
  assert.ok(revoked.includes(members.member.userId));
});

test('sign-in never touches a role an owner gave by hand', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  await signIn('manager', []);
  assert.deepEqual(await held('manager'), [ROLE]);
});

test('groups never give the role to guests, admins or owners', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  for (const name of ['guest', 'admin', 'owner']) {
    await signIn(name, ['security']);
    assert.deepEqual(await held(name), [], name);
  }
});

test('an unreadable group list changes nothing', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  await signIn('member', ['security']);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: members.member.userId } });
  const ctx = await mapping.prepare(provider, { _claim_names: { groups: 'src1' } }, user.id);
  await mapping.apply(provider, user, ctx);
  assert.deepEqual(await held('member'), [ROLE]);
});

test('removing the rule takes the role from everyone it gave it to and signs them out', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  await signIn('member', ['security']);
  await setRules([]);
  assert.deepEqual(await held('member'), []);
  assert.deepEqual(await held('manager'), [ROLE], 'a role given by hand stays');
  assert.deepEqual(signedOut, [members.member.userId]);
});

test('deleting the identity provider takes its roles with it', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  await signIn('member', ['security']);
  await prisma.identityProvider.delete({ where: { id: provider.id } });
  assert.deepEqual(await held('member'), []);
});

test('a directory change grants and withdraws the role without a sign-in', async () => {
  await setRules([{ value: 'security', role: ROLE }]);
  const { userId } = members.member;
  const none = new Set<string>();
  const inGroup = new Set(['security']);
  await mapping.syncDirectoryChanges(org, [{ userId, before: none, after: inGroup }]);
  assert.deepEqual(await held('member'), [ROLE]);
  await mapping.syncDirectoryChanges(org, [{ userId, before: none, after: new Set(['eng']) }]);
  assert.deepEqual(await held('member'), [ROLE], 'an unrelated group changes nothing');
  await mapping.syncDirectoryChanges(org, [{ userId, before: inGroup, after: none }]);
  assert.deepEqual(await held('member'), []);
});

test('rules only accept known roles, once per group, from one provider', async () => {
  const bad = [
    [{ value: 'security', role: 'owner' }],
    [{ value: 'security', role: 'admin' }],
    [{ value: '', role: ROLE }],
    [
      { value: 'security', role: ROLE },
      { value: 'security', role: ROLE }
    ]
  ];
  for (const rules of bad) await assert.rejects(setRules(rules), BadRequestException);
  await setRules([{ value: 'security', role: ROLE }]);
  const second = await prisma.identityProvider.create({
    data: { organizationId: org, slug: `idp-${randomUUID()}`, name: 'Second', protocol: 'oidc' }
  });
  await assert.rejects(
    mapping.replaceExtraRoleRules(
      second,
      org,
      { rules: [{ value: 'x', role: ROLE }] },
      { userId: members.owner.userId }
    ),
    ConflictException
  );
});
