import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { platformImageRepo } from './image-ownership';
import { repoOwners } from './repo-owner';

export const ORG_BOUNDARY_MESSAGE =
  'The destination project is no longer in the same organization, so nothing was moved.';

export async function lockProjects(
  tx: Prisma.TransactionClient,
  projectIds: string[]
): Promise<void> {
  const ids = [...new Set(projectIds)].sort();
  await tx.$queryRaw`SELECT id FROM projects WHERE id::text IN (${Prisma.join(ids)}) ORDER BY id FOR NO KEY UPDATE`;
}

export async function assertProjectsInOrg(
  tx: Prisma.TransactionClient,
  projectIds: string[],
  organizationId: string
): Promise<void> {
  await lockProjects(tx, projectIds);
  for (const id of new Set(projectIds)) {
    const project = await tx.project.findUnique({
      where: { id },
      select: { organizationId: true }
    });
    if (!project || project.organizationId !== organizationId) {
      throw new NotFoundException(ORG_BOUNDARY_MESSAGE);
    }
  }
}

function label(row: { name: string; displayName?: string | null }): string {
  return row.displayName ?? row.name;
}

type BlockerReader = Pick<
  PrismaService,
  'deployment' | 'database' | 'resourceBinding' | 'jobStep' | 'databaseOperation' | 'project'
>;

export async function transferBlockers(
  db: BlockerReader,
  project: { id: string; name: string; namespace: string; organizationId: string },
  registryProject: string | null,
  now = Date.now()
): Promise<string[]> {
  const blockers: string[] = [];
  const [deployments, databases] = await Promise.all([
    db.deployment.findMany({
      where: { projectId: project.id },
      select: { id: true, name: true, displayName: true, image: true, hostNetwork: true }
    }),
    db.database.findMany({
      where: { projectId: project.id },
      select: { id: true, name: true }
    })
  ]);
  const deploymentIds = new Set(deployments.map((d) => d.id));
  const databaseIds = new Set(databases.map((d) => d.id));

  for (const deployment of deployments) {
    if (!deployment.hostNetwork) continue;
    blockers.push(
      `${label(deployment)} uses the host network, which a superadmin granted for this organization. Turn off host networking first.`
    );
  }

  const bindings = await db.resourceBinding.findMany({
    where: {
      OR: [
        { deployment: { projectId: project.id } },
        { resourceId: { in: [...deploymentIds, ...databaseIds] } }
      ]
    },
    select: {
      resourceId: true,
      deployment: { select: { name: true, displayName: true, projectId: true } }
    }
  });
  for (const binding of bindings) {
    const resourceHere =
      deploymentIds.has(binding.resourceId) || databaseIds.has(binding.resourceId);
    if ((binding.deployment.projectId === project.id) === resourceHere) continue;
    blockers.push(
      binding.deployment.projectId === project.id
        ? `${label(binding.deployment)} is connected to a resource in another project. Disconnect it first.`
        : `${label(binding.deployment)} in another project is connected to a resource in ${project.name}. Disconnect it first.`
    );
  }

  const steps = await db.jobStep.findMany({
    where: {
      OR: [
        { job: { projectId: project.id }, deployment: { projectId: { not: project.id } } },
        { job: { projectId: { not: project.id } }, deployment: { projectId: project.id } }
      ]
    },
    select: { job: { select: { name: true } } }
  });
  for (const name of new Set(steps.map((step) => step.job.name))) {
    blockers.push(`The job ${name} runs an app from another project. Update its steps first.`);
  }

  const outside = await db.deployment.findMany({
    where: {
      projectId: { not: project.id },
      image: { contains: `/${project.namespace}-` }
    },
    select: { id: true, name: true, displayName: true, image: true }
  });
  const repoOf = (image: string | null) =>
    image ? platformImageRepo(image, registryProject) : null;
  const owners = await repoOwners(
    db,
    [...deployments, ...outside].map((d) => repoOf(d.image)).filter((r): r is string => Boolean(r))
  );
  for (const deployment of deployments) {
    const repo = repoOf(deployment.image);
    const owner = repo ? owners.get(repo) : undefined;
    if (owner && owner.id !== project.id) {
      blockers.push(
        `${label(deployment)} still runs an image built in another project. Rebuild it first.`
      );
    }
  }
  for (const deployment of outside) {
    const repo = repoOf(deployment.image);
    if (repo && owners.get(repo)?.id === project.id) {
      blockers.push(
        `${label(deployment)} in another project still runs an image built in ${project.name}. Rebuild it first.`
      );
    }
  }

  const operations = await db.databaseOperation.findMany({
    where: {
      OR: [
        { status: { in: ['pending', 'running'] } },
        {
          kind: { in: ['move', 'restore'] },
          status: 'succeeded',
          finishedAt: { gte: new Date(now - 7 * 86_400_000) }
        }
      ]
    },
    select: { status: true, databaseId: true, source: true, request: true, result: true }
  });
  for (const op of operations) {
    const source = (op.source ?? {}) as { projectId?: string; name?: string };
    const request = (op.request ?? {}) as { projectId?: string };
    const active = op.status !== 'succeeded';
    if (active) {
      if (
        source.projectId === project.id ||
        request.projectId === project.id ||
        (op.databaseId !== null && databaseIds.has(op.databaseId))
      ) {
        blockers.push(
          `An operation is running on the database ${source.name ?? ''}. Wait for it to finish.`
        );
      }
      continue;
    }
    const retired = ((op.result ?? {}) as { retired?: { deleted?: boolean } }).retired;
    if (
      retired &&
      !retired.deleted &&
      source.projectId === project.id &&
      op.databaseId !== null &&
      !databaseIds.has(op.databaseId)
    ) {
      blockers.push(
        `${project.name} still holds the old copy of ${source.name ?? 'a database'}, which moved out. Orchard removes old copies after 24 hours.`
      );
    }
  }
  return [...new Set(blockers)];
}
