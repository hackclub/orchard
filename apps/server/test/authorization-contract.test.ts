import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuthorizationService } from '../src/auth/authorization.service';
import { requestAuthStorage, type RequestAuthContext } from '../src/auth/request-context';

const SNAPSHOT = join(__dirname, 'authorization-contract.snapshot.json');

const ORG_ROLES = ['owner', 'admin', 'member', 'guest', 'none'] as const;
const PROJECT_ROLES = ['admin', 'member', 'viewer', 'made-up', 'none'] as const;

interface Person {
  orgRole: (typeof ORG_ROLES)[number];
  projectRole: (typeof PROJECT_ROLES)[number];
  disabled?: boolean;
  superadmin?: boolean;
  ssoEnforced?: boolean;
  extraRoles?: string[];
}

const CREDENTIALS: Record<string, { ctx: RequestAuthContext; person?: Partial<Person> }> = {
  session: { ctx: { browserSession: true, sessionId: 'session' } },
  'token for this project': { ctx: { apiTokenId: 'token', tokenProjectIds: ['project'] } },
  'token for another project': { ctx: { apiTokenId: 'token', tokenProjectIds: ['elsewhere'] } },
  'session of another org': { ctx: { browserSession: true, sessionOrgId: 'other-org' } },
  'sso required but not used': {
    ctx: { browserSession: true, sessionId: 'session' },
    person: { ssoEnforced: true }
  },
  'access turned off': {
    ctx: { browserSession: true, sessionId: 'session' },
    person: { disabled: true }
  },
  superadmin: {
    ctx: { browserSession: true, sessionId: 'session' },
    person: { superadmin: true }
  }
};

function service(person: Person) {
  const member =
    person.orgRole === 'none'
      ? null
      : {
          role: person.orgRole,
          status: person.disabled ? 'disabled' : 'active',
          extraRoles: (person.extraRoles ?? []).map((role) => ({ role }))
        };
  const prisma = {
    user: { findUnique: async () => ({ isSuperAdmin: Boolean(person.superadmin) }) },
    organization: { findUnique: async () => ({ id: 'org' }) },
    organizationMember: {
      findUnique: async () => member,
      findFirst: async ({ where }: any) =>
        member && (!where.status || member.status === where.status) ? member : null
    },
    project: {
      findUnique: async () => ({ id: 'project', organizationId: 'org', ownerId: 'someone' }),
      findMany: async ({ where }: any) =>
        ['project', 'second'].filter((id) => where.id.in.includes(id)).map((id) => ({ id }))
    },
    projectMember: {
      findFirst: async () =>
        person.projectRole === 'none' ? null : { role: { name: person.projectRole } },
      findMany: async () => (person.projectRole === 'none' ? [] : [{ projectId: 'project' }])
    },
    orgSsoSettings: {
      findFirst: async () =>
        person.ssoEnforced ? { organizationId: 'org', guestsUseOwnLogin: false } : null
    },
    sessionOrgGrant: { findUnique: async () => null }
  };
  return new AuthorizationService(prisma as any, {} as any);
}

const GATES: Record<string, (authz: AuthorizationService) => Promise<unknown>> = {
  orgMember: (a) => a.requireOrgMember('org', 'user'),
  orgAdmin: (a) => a.requireOrgAdmin('org', 'user'),
  orgOwner: (a) => a.requireOrgOwner('org', 'user'),
  createProjects: (a) => a.requireOrgCanCreateProjects('org', 'user'),
  physicalMember: (a) => a.requirePhysicalOrgMembership('org', 'user'),
  projectView: (a) => a.requireProjectView('project', 'user'),
  projectEdit: (a) => a.requireProjectEdit('project', 'user'),
  projectEnvReveal: (a) =>
    a.requireProjectPermission('project', 'user', 'project.env.reveal', 'read secret values'),
  projectMembers: (a) => a.requireProjectManageMembers('project', 'user'),
  projectDelete: (a) => a.requireProjectDelete('project', 'user'),
  projectTransfer: (a) => a.requireProjectOwnershipTransfer('project', 'user')
};

async function outcome(run: () => Promise<unknown>): Promise<'yes' | '403' | '404'> {
  try {
    await run();
    return 'yes';
  } catch (error) {
    if (error instanceof ForbiddenException) return '403';
    if (error instanceof NotFoundException) return '404';
    throw error;
  }
}

async function describe(person: Person, ctx: RequestAuthContext): Promise<string> {
  const authz = service(person);
  return requestAuthStorage.run({ ...ctx }, async () => {
    const byOutcome: Record<string, string[]> = { yes: [], '403': [], '404': [] };
    for (const [name, gate] of Object.entries(GATES)) {
      byOutcome[await outcome(() => gate(authz))].push(name);
    }
    const visible = await authz
      .listVisibleProjectIds('org', 'user')
      .then((ids) => (ids === null ? 'all' : `[${ids.join(',')}]`))
      .catch(() => '404');
    return [
      ...Object.entries(byOutcome)
        .filter(([, names]) => names.length)
        .map(([key, names]) => `${key}: ${names.join(' ')}`),
      `sees: ${visible}`
    ].join(' | ');
  });
}

async function contract(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [credential, { ctx, person }] of Object.entries(CREDENTIALS)) {
    for (const orgRole of ORG_ROLES) {
      for (const projectRole of PROJECT_ROLES) {
        const key = `${credential} / org ${orgRole} / project ${projectRole}`;
        out[key] = await describe({ orgRole, projectRole, ...person }, ctx);
      }
    }
    for (const projectRole of PROJECT_ROLES) {
      out[`${credential} / org member + security_manager / project ${projectRole}`] =
        await describe(
          { orgRole: 'member', projectRole, extraRoles: ['security_manager'], ...person },
          ctx
        );
    }
  }
  return out;
}

test('an extra role changes nothing for anyone it is not meant for', async () => {
  for (const [credential, { ctx, person }] of Object.entries(CREDENTIALS)) {
    for (const orgRole of ORG_ROLES) {
      for (const projectRole of PROJECT_ROLES) {
        const without = await describe({ orgRole, projectRole, ...person }, ctx);
        const where = `${credential} / org ${orgRole} / project ${projectRole}`;
        const unknown = ['made-up', 'SECURITY_MANAGER', 'owner', ''];
        assert.equal(
          await describe({ orgRole, projectRole, extraRoles: unknown, ...person }, ctx),
          without,
          `an unknown extra role gave access: ${where}`
        );
        if (orgRole === 'member') continue;
        assert.equal(
          await describe(
            { orgRole, projectRole, extraRoles: ['security_manager'], ...person },
            ctx
          ),
          without,
          `security_manager changed a ${orgRole}: ${where}`
        );
      }
    }
  }
});

test('what every role can do has not changed', async () => {
  const actual = await contract();
  if (process.env.UPDATE_SNAPSHOT) {
    writeFileSync(SNAPSHOT, `${JSON.stringify(actual, null, 2)}\n`);
    return;
  }
  assert.ok(existsSync(SNAPSHOT), 'run with UPDATE_SNAPSHOT=1 to create the snapshot');
  const expected = JSON.parse(readFileSync(SNAPSHOT, 'utf8')) as Record<string, string>;
  const changed = [...new Set([...Object.keys(expected), ...Object.keys(actual)])]
    .filter((key) => expected[key] !== actual[key])
    .map(
      (key) => `${key}\n    was: ${expected[key] ?? '(new)'}\n    now: ${actual[key] ?? '(gone)'}`
    );
  assert.deepEqual(
    changed,
    [],
    `A role gained or lost access. If that is intended, rerun with UPDATE_SNAPSHOT=1 and review every line of the diff:\n${changed.join('\n')}`
  );
});
