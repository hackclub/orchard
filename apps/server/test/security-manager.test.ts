import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '../src/auth/authorization.service';
import {
  EXTRA_ROLES,
  ORG_PERMISSIONS,
  PROJECT_PERMISSIONS,
  everyProjectPermissions,
  orgPermissions
} from '../src/auth/permissions';
import { requestAuthStorage, type RequestAuthContext } from '../src/auth/request-context';
import { ProtectionService } from '../src/auth/protection.service';
import { DeploymentsService } from '../src/projects/deployments.service';
import { AuthDoorV1 } from '../src/grafts/doors/auth.door';
import {
  registerOwnedClasses,
  setGraftRecords,
  type GraftRecord
} from '../src/grafts/graft-registry';

const ORG_ALLOWED = [
  'org.view',
  'org.projects.create',
  'org.members.access.read',
  'org.members.disable',
  'org.audit.read',
  'org.sso.read'
];
const ORG_DENIED = ['org.manage', 'org.roles.manage'];
const PROJECT_ALLOWED = [
  'project.view',
  'project.app.stop',
  'project.logs.read',
  'project.security.read',
  'project.security.scan'
];
const PROJECT_DENIED = [
  'project.app.open',
  'project.edit',
  'project.env.reveal',
  'project.members.manage',
  'project.delete'
];

const BROWSER: RequestAuthContext = { browserSession: true, sessionId: 'session' };

interface Member {
  role: 'owner' | 'admin' | 'member' | 'guest';
  status?: 'active' | 'disabled';
  extraRoles?: string[];
}

function authorization(member: Member | null, projectRole: string | null = null) {
  const row = member && {
    role: member.role,
    status: member.status ?? 'active',
    extraRoles: (member.extraRoles ?? ['security_manager']).map((role) => ({ role }))
  };
  const active = row?.status === 'active' ? row : null;
  return new AuthorizationService(
    {
      user: { findUnique: async () => ({ isSuperAdmin: false }) },
      organizationMember: {
        findUnique: async ({ where }: any) =>
          where.organizationId_userId.organizationId === 'org' ? row : null,
        findFirst: async ({ where }: any) => (where.organizationId === 'org' ? active : null)
      },
      project: {
        findUnique: async ({ where }: any) => ({
          id: where.id,
          organizationId: where.id === 'foreign' ? 'other-org' : 'org'
        }),
        findMany: async ({ where }: any) => where.id.in.map((id: string) => ({ id }))
      },
      projectMember: {
        findFirst: async () => (projectRole ? { role: { name: projectRole } } : null),
        findMany: async () => []
      },
      orgSsoSettings: { findFirst: async () => null },
      sessionOrgGrant: { findUnique: async () => null }
    } as any,
    {} as any
  );
}

const as = <T>(ctx: RequestAuthContext, run: () => Promise<T>) =>
  requestAuthStorage.run({ ...ctx }, run);

test('the permission table is exactly what was agreed', () => {
  assert.deepEqual([...EXTRA_ROLES], ['security_manager']);
  assert.deepEqual([...ORG_ALLOWED, ...ORG_DENIED].sort(), [...ORG_PERMISSIONS].sort());
  assert.deepEqual([...PROJECT_ALLOWED, ...PROJECT_DENIED].sort(), [...PROJECT_PERMISSIONS].sort());
  assert.deepEqual([...orgPermissions('member', ['security_manager'])].sort(), ORG_ALLOWED.sort());
  assert.deepEqual(
    [...everyProjectPermissions('member', ['security_manager'])].sort(),
    PROJECT_ALLOWED.sort()
  );
});

test('a security manager gets those permissions in every project, and no others', async () => {
  const authz = authorization({ role: 'member' });
  await as(BROWSER, async () => {
    for (const permission of ORG_ALLOWED) {
      await authz.requireOrgPermission('org', 'user', permission as any, 'do that');
    }
    for (const permission of ORG_DENIED) {
      await assert.rejects(
        authz.requireOrgPermission('org', 'user', permission as any, 'do that'),
        ForbiddenException,
        permission
      );
    }
    for (const permission of PROJECT_ALLOWED) {
      await authz.requireProjectPermission('project', 'user', permission as any, 'do that');
    }
    for (const permission of PROJECT_DENIED) {
      await assert.rejects(
        authz.requireProjectPermission('project', 'user', permission as any, 'do that'),
        ForbiddenException,
        permission
      );
    }
    assert.equal(await authz.listVisibleProjectIds('org', 'user'), null, 'sees every project');
  });
});

test('the role adds to a project role and never takes away from it', async () => {
  const authz = authorization({ role: 'member' }, 'member');
  await as(BROWSER, async () => {
    await authz.requireProjectEdit('project', 'user');
    await authz.requireProjectPermission('project', 'user', 'project.app.open', 'open apps');
  });
});

test('nobody outside the role gets its permissions', async () => {
  const people: Record<string, Member | null> = {
    'plain member': { role: 'member', extraRoles: [] },
    'unknown extra role': { role: 'member', extraRoles: ['security_admin'] },
    'guest holding the role': { role: 'guest' },
    'turned off': { role: 'member', status: 'disabled' },
    stranger: null
  };
  for (const [name, person] of Object.entries(people)) {
    const authz = authorization(person);
    await as(BROWSER, async () => {
      await assert.rejects(
        authz.requireProjectPermission('project', 'user', 'project.app.stop', 'stop'),
        NotFoundException,
        name
      );
      await assert.rejects(
        authz.requireOrgPermission('org', 'user', 'org.audit.read', 'read the audit log'),
        name === 'turned off' || name === 'stranger' ? NotFoundException : ForbiddenException,
        name
      );
    });
  }
});

test('the role stops at the organization it was given in', async () => {
  const authz = authorization({ role: 'member' });
  await as(BROWSER, async () => {
    await assert.rejects(
      authz.requireProjectPermission('foreign', 'user', 'project.app.stop', 'stop'),
      NotFoundException
    );
    await assert.rejects(
      authz.requireOrgPermission('other-org', 'user', 'org.audit.read', 'read'),
      NotFoundException
    );
  });
  await as({ browserSession: true, sessionOrgId: 'other-org' }, async () => {
    await assert.rejects(
      authz.requireOrgPermission('org', 'user', 'org.audit.read', 'read'),
      NotFoundException
    );
  });
});

test('a project token carries the role into its own project and nowhere else', async () => {
  const authz = authorization({ role: 'member' });
  await as({ apiTokenId: 'token', tokenProjectIds: ['project'] }, async () => {
    await authz.requireProjectPermission('project', 'user', 'project.app.stop', 'stop');
    await assert.rejects(
      authz.requireProjectPermission('second', 'user', 'project.app.stop', 'stop'),
      NotFoundException
    );
    for (const permission of ORG_ALLOWED.filter((p) => p !== 'org.view')) {
      await assert.rejects(
        authz.requireOrgPermission('org', 'user', permission as any, 'do that'),
        ForbiddenException,
        permission
      );
    }
  });
});

test('extensions keep seeing the plain org role', async () => {
  const authz = authorization({ role: 'member' });
  await as(BROWSER, async () => {
    const base = authz.baseRolesOnly();
    assert.equal(await base.getProjectAccess('project', 'user'), null);
    assert.deepEqual((await base.getOrgAccess('org', 'user'))?.extraRoles, []);
    assert.ok(await authz.getProjectAccess('project', 'user'), 'the original is not changed');
  });
});

test('the extension auth door answers with the plain org role and the old shape', async () => {
  class Parent {}
  setGraftRecords([
    { id: 'g', dir: '/tmp/g', status: 'loaded', warnings: [], manifest: { capabilities: [] } }
  ] as unknown as GraftRecord[]);
  registerOwnedClasses('g', [Parent]);
  const door = new AuthDoorV1(
    new Parent(),
    authorization({ role: 'member' }),
    {} as any,
    {} as any
  );
  await as(BROWSER, async () => {
    assert.equal(await door.getProjectAccess('project', 'user'), null);
    await assert.rejects(door.requireProjectView('project', 'user'), NotFoundException);
    const org = await door.getOrgAccess('org', 'user');
    assert.equal(org?.role, 'member');
    assert.ok(!('extraRoles' in org!) && !('permissions' in org!));
  });
});

test('seeing an app does not open the site behind its login', async () => {
  for (const [projectRole, opens] of [
    [null, false],
    ['viewer', true]
  ] as const) {
    const protection = Object.create(ProtectionService.prototype) as any;
    protection.authz = authorization({ role: 'member' }, projectRole);
    protection.userAccessCache = new Map();
    protection.prisma = {
      ingress: {
        findUnique: async () => ({ projectId: 'project', project: { organizationId: 'org' } })
      }
    };
    assert.equal(await as(BROWSER, () => protection.checkUserAccess('ingress', 'user')), opens);
  }
});

function deployments(
  member: Member | null,
  row: Record<string, unknown> = {},
  projectRole: string | null = null
) {
  const queued: string[] = [];
  const updates: Record<string, unknown>[] = [];
  const service = Object.create(DeploymentsService.prototype) as any;
  Object.assign(service, {
    logger: { warn() {} },
    authz: authorization(member, projectRole),
    usersService: { findOrCreateByClerkId: async () => ({ id: 'user', email: 'user@x' }) },
    prisma: {
      deployment: {
        findUnique: async () => ({
          id: 'dep',
          name: 'web',
          projectId: 'project',
          project: { id: 'project', organizationId: 'org', organization: {} },
          stopped: false,
          ...row
        }),
        update: async ({ data }: any) => {
          updates.push(data);
          return {};
        }
      }
    },
    audit: { log: async () => {} },
    applyPipelineEnabled: () => true,
    applyQueue: { enqueue: async ({ opType }: any) => queued.push(opType) },
    syncDisruptionBudget: async () => {}
  });
  return { service, queued, updates };
}

test('a security manager can stop any app, including one from a compose stack', async () => {
  for (const row of [{}, { composeStackId: 'stack' }]) {
    const { service, queued, updates } = deployments({ role: 'member' }, row);
    await as(BROWSER, () => service.stopDeployment('dep', 'user'));
    assert.deepEqual(updates, [{ stopped: true }]);
    assert.deepEqual(queued, ['deployment.scale']);
  }
});

test('stopping is refused before anything is touched, and starting still needs edit access', async () => {
  const plain = deployments({ role: 'member', extraRoles: [] });
  await assert.rejects(
    as(BROWSER, () => plain.service.stopDeployment('dep', 'user')),
    NotFoundException
  );
  const viewer = deployments({ role: 'member', extraRoles: [] }, {}, 'viewer');
  await assert.rejects(
    as(BROWSER, () => viewer.service.stopDeployment('dep', 'user')),
    ForbiddenException
  );
  const manager = deployments({ role: 'member' }, { stopped: true });
  await assert.rejects(
    as(BROWSER, () => manager.service.startDeployment('dep', 'user')),
    ForbiddenException
  );
  assert.deepEqual(
    [plain, viewer, manager].flatMap((attempt) => [attempt.updates, attempt.queued]),
    [[], [], [], [], [], []]
  );
});
