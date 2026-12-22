import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NotFoundException } from '@nestjs/common';
import { assertProjectsInOrg, transferBlockers } from '../src/projects/org-boundary';
import { repoOwner, reposWithinOrg } from '../src/projects/repo-owner';
import { assertImageOwnedByProject } from '../src/projects/image-ownership';
import { ResourceBindingsService } from '../src/projects/resource-bindings.service';
import { JobsOrchestratorService } from '../src/jobs/jobs-orchestrator.service';

const PROJECTS = [
  { id: 'p1', namespace: 'orchard-acme-shop', organizationId: 'org-1' },
  { id: 'p2', namespace: 'orchard-acme-shop-staging', organizationId: 'org-1' },
  { id: 'p9', namespace: 'orchard-rival-api', organizationId: 'org-2' }
];

const projectReader = {
  findMany: async ({ where }: any) =>
    PROJECTS.filter((p) => where.namespace.in.includes(p.namespace)),
  findUnique: async ({ where }: any) => PROJECTS.find((p) => p.id === where.id) ?? null
};

test('the longest matching namespace owns an image repository', () => {
  assert.equal(repoOwner('orchard-acme-shop-staging-web', PROJECTS)?.id, 'p2');
  assert.equal(repoOwner('orchard-acme-shop-web', PROJECTS)?.id, 'p1');
  assert.equal(repoOwner('orchard-acme', PROJECTS), null);
});

test('image repositories of another organization are dropped', async () => {
  const repos = ['orchard-acme-shop-web', 'orchard-rival-api-web'];
  const db = { project: projectReader };
  assert.deepEqual(await reposWithinOrg(db, 'org-1', repos), ['orchard-acme-shop-web']);
  assert.deepEqual(await reposWithinOrg(db, 'org-2', repos), ['orchard-rival-api-web']);
});

test('an app cannot run an image another organization built, even if it once ran it', async () => {
  const previous = process.env.DOCKER_REGISTRY_PULL;
  process.env.DOCKER_REGISTRY_PULL = 'registry.orchard.test';
  try {
    const prisma: any = {
      project: projectReader,
      deployment: { findFirst: async () => ({ id: 'd1' }), findMany: async () => [{ id: 'd1' }] },
      buildRun: { findFirst: async () => ({ id: 'b1' }) },
      deploymentImageHistory: { findFirst: async () => ({ id: 'h1' }) }
    };
    await assert.rejects(() =>
      assertImageOwnedByProject(
        prisma,
        'registry.orchard.test/orchard/orchard-rival-api-web:1',
        { id: 'p1', namespace: 'orchard-acme-shop' } as any,
        'orchard'
      )
    );
  } finally {
    if (previous === undefined) delete process.env.DOCKER_REGISTRY_PULL;
    else process.env.DOCKER_REGISTRY_PULL = previous;
  }
});

test('a move only commits while both projects are in the organization it started in', async () => {
  const locked: unknown[] = [];
  const tx: any = {
    $queryRaw: async (...args: unknown[]) => locked.push(args),
    project: projectReader
  };
  await assertProjectsInOrg(tx, ['p1', 'p2'], 'org-1');
  assert.equal(locked.length, 1);
  await assert.rejects(() => assertProjectsInOrg(tx, ['p1', 'p9'], 'org-1'), NotFoundException);
  await assert.rejects(() => assertProjectsInOrg(tx, ['p1', 'gone'], 'org-1'), NotFoundException);
});

test('a connection to a database of another organization gives an app nothing', async () => {
  const databases = [
    { id: 'db-1', name: 'main', organizationId: 'org-1' },
    { id: 'db-9', name: 'theirs', organizationId: 'org-2' }
  ].map((d) => ({
    ...d,
    status: 'ready',
    dbUser: 'u',
    dbPassword: `password-of-${d.name}`,
    host: 'h',
    port: 5432,
    dbName: 'app'
  }));
  const prisma: any = {
    deployment: {
      findUnique: async () => ({ project: { organizationId: 'org-1' } }),
      findMany: async () => []
    },
    database: {
      findMany: async ({ where }: any) =>
        databases.filter(
          (d) =>
            where.id.in.includes(d.id) &&
            (!where.project || where.project.organizationId === d.organizationId)
        )
    },
    resourceBinding: {
      findMany: async () => [
        { name: 'ours', resourceType: 'database', resourceId: 'db-1' },
        { name: 'theirs', resourceType: 'database', resourceId: 'db-9' }
      ]
    }
  };
  const crypto = { maybeDecrypt: (v: any) => v, open: (v: string) => v };
  const svc = new ResourceBindingsService(prisma, {} as any, {} as any, crypto as any);
  const values = await svc.valuesFor('dep-1');
  assert.deepEqual(Object.keys(values), ['ours']);
  assert.ok(!JSON.stringify(values).includes('password-of-theirs'));
});

test('a job step cannot run as an app of another organization', async () => {
  const prisma: any = {
    deployment: {
      findUnique: async () => ({
        id: 'dep-9',
        image: 'x/y:1',
        envVars: [{ key: 'SECRET', value: 'theirs', secret: false }],
        project: { id: 'p9', organizationId: 'org-2' }
      })
    }
  };
  const svc = Object.create(JobsOrchestratorService.prototype) as any;
  svc.prisma = prisma;
  svc.crypto = { maybeDecrypt: (v: any) => v, open: (v: string) => v };
  svc.loadSharedVars = async () => [];
  svc.quotas = { podSizing: async () => ({ cpuMilli: 100, memoryBytes: 1 }) };
  const step = { id: 's1', name: 'run', type: 'app', deploymentId: 'dep-9', envVars: [] };
  const job = { id: 'j1', environmentId: null, project: { id: 'p1', organizationId: 'org-1' } };
  await assert.rejects(() => svc.resolveStep(step, job), /no longer exists/);
});

function blockerWorld(over: Record<string, any[]> = {}) {
  const pick = (key: string) => async () => over[key] ?? [];
  return {
    project: projectReader,
    deployment: {
      findMany: async ({ where }: any) =>
        typeof where.projectId === 'string' ? (over.deployments ?? []) : (over.outside ?? [])
    },
    database: { findMany: pick('databases') },
    resourceBinding: { findMany: pick('bindings') },
    jobStep: { findMany: pick('steps') },
    databaseOperation: { findMany: pick('operations') }
  } as any;
}

const SHOP = { ...PROJECTS[0], name: 'Shop' };
const app = (name: string, projectId: string) => ({ name, displayName: null, projectId });

test('a project with nothing shared can leave its organization', async () => {
  assert.deepEqual(
    await transferBlockers(
      blockerWorld({
        deployments: [{ id: 'd1', name: 'web', displayName: null, image: 'nginx:1' }],
        databases: [{ id: 'db-1', name: 'main' }],
        bindings: [{ resourceId: 'db-1', deployment: app('web', 'p1') }]
      }),
      SHOP,
      'orchard'
    ),
    []
  );
});

for (const [title, over, expected] of [
  [
    'its app uses a database of another project',
    { bindings: [{ resourceId: 'db-2', deployment: app('web', 'p1') }] },
    /web is connected to a resource in another project/
  ],
  [
    'an app of another project uses its database',
    {
      databases: [{ id: 'db-1', name: 'main' }],
      bindings: [{ resourceId: 'db-1', deployment: app('worker', 'p2') }]
    },
    /worker in another project is connected/
  ],
  [
    'a job runs an app across projects',
    { steps: [{ job: { name: 'nightly' } }] },
    /nightly runs an app from another project/
  ],
  [
    'a database is being moved',
    {
      operations: [
        { status: 'running', databaseId: 'db-7', source: { projectId: 'p1', name: 'main' } }
      ]
    },
    /operation is running on the database main/
  ],
  [
    'one of its databases is being copied into another project',
    {
      databases: [{ id: 'db-1', name: 'main' }],
      operations: [
        {
          status: 'running',
          databaseId: 'db-7',
          source: { projectId: 'p2', name: 'replica' },
          request: { source: { databaseId: 'db-1' } }
        }
      ]
    },
    /operation is running on the database replica/
  ],
  [
    'it still holds the old copy of a database that moved out',
    {
      operations: [
        {
          status: 'succeeded',
          databaseId: 'db-7',
          source: { projectId: 'p1', name: 'main' },
          result: { retired: { clusterName: 'old' } }
        }
      ]
    },
    /still holds the old copy of main/
  ]
] as const) {
  test(`a project cannot leave its organization while ${title}`, async () => {
    const blockers = await transferBlockers(blockerWorld(over as any), SHOP, 'orchard');
    assert.equal(blockers.length, 1);
    assert.match(blockers[0], expected);
  });
}

test('a project cannot leave its organization while images are shared across projects', async () => {
  const previous = process.env.DOCKER_REGISTRY_PULL;
  process.env.DOCKER_REGISTRY_PULL = 'registry.orchard.test';
  const image = (repo: string) => `registry.orchard.test/orchard/${repo}:1`;
  try {
    const blockers = await transferBlockers(
      blockerWorld({
        deployments: [
          { id: 'd1', name: 'web', displayName: null, image: image('orchard-acme-shop-staging-x') }
        ],
        outside: [
          { id: 'd2', name: 'worker', displayName: null, image: image('orchard-acme-shop-web') }
        ]
      }),
      SHOP,
      'orchard'
    );
    assert.equal(blockers.length, 2);
    assert.match(blockers[0], /web still runs an image built in another project/);
    assert.match(blockers[1], /worker in another project still runs an image built in Shop/);
  } finally {
    if (previous === undefined) delete process.env.DOCKER_REGISTRY_PULL;
    else process.env.DOCKER_REGISTRY_PULL = previous;
  }
});

test('old copies left by restores count too, but only once the database has moved out', async () => {
  const wheres: any[] = [];
  const operations = [
    {
      status: 'succeeded',
      databaseId: 'db-7',
      source: { projectId: 'p1', name: 'main' },
      result: { retired: { clusterName: 'before-restore' } }
    }
  ];
  const gone = blockerWorld({ operations });
  gone.databaseOperation.findMany = async ({ where }: any) => {
    wheres.push(where);
    return operations;
  };
  assert.equal((await transferBlockers(gone, SHOP, 'orchard')).length, 1);
  assert.deepEqual(wheres[0].OR[1].kind, { in: ['move', 'restore'] });
  const still = blockerWorld({ operations, databases: [{ id: 'db-7', name: 'main' }] });
  assert.deepEqual(await transferBlockers(still, SHOP, 'orchard'), []);
});
