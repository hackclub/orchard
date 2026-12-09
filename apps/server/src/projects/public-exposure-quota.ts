import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { countLimit, INSTANCE_LIMITS, nodePortExposureEnabled } from '../quotas/instance-limits';

export { nodePortExposureEnabled };

export const DEFAULT_MAX_PUBLIC_PORTS_PER_ORG = INSTANCE_LIMITS.publicPortsPerOrg.fallback;

export function maxPublicPortsPerOrg(env: NodeJS.ProcessEnv = process.env): number {
  return countLimit('publicPortsPerOrg', env);
}

export function assertWithinPublicPortLimit(
  used: number,
  limit = maxPublicPortsPerOrg(),
  countsKeptNumbers = false
): void {
  if (limit > 0 && used >= limit) {
    if (countsKeptNumbers) {
      throw new BadRequestException(
        `This organization already uses ${used} public ports (limit ${limit}), counting private ports that keep their number. Close one, or remove a port you no longer need, before opening another.`
      );
    }
    throw new BadRequestException(
      `This organization already exposes ${used} public ports (limit ${limit}). Close one before opening another.`
    );
  }
}

type Counter<Where> = { count(args: { where: Where }): PromiseLike<number> };

type QuotaDb = {
  service: Counter<Prisma.ServiceWhereInput>;
  servicePort: Counter<Prisma.ServicePortWhereInput>;
  database: Counter<Prisma.DatabaseWhereInput>;
};

export async function assertOrgCanExposePublicPort(
  prisma: QuotaDb,
  organizationId: string,
  opts: { keptNumbers?: boolean; exceptServicePortId?: string } = {}
): Promise<void> {
  const limit = maxPublicPortsPerOrg();
  if (limit === 0) return;
  const held: Prisma.ServicePortWhereInput = opts.keptNumbers
    ? { OR: [{ publicEnabled: true }, { reservedPublicPort: { not: null } }] }
    : { publicEnabled: true };
  const [external, published, databases] = await Promise.all([
    prisma.service.count({
      where: { type: 'external', deployment: { project: { organizationId } } }
    }),
    prisma.servicePort.count({
      where: {
        ...held,
        service: { deployment: { project: { organizationId } } },
        ...(opts.exceptServicePortId ? { id: { not: opts.exceptServicePortId } } : {})
      }
    }),
    prisma.database.count({ where: { publicEnabled: true, project: { organizationId } } })
  ]);
  assertWithinPublicPortLimit(external + published + databases, limit, opts.keptNumbers === true);
}

export async function assertOrgCanExposeNodePort(
  prisma: QuotaDb,
  organizationId: string
): Promise<void> {
  if (!nodePortExposureEnabled()) {
    throw new BadRequestException(
      'Exposing a raw node port is disabled on this instance. Use a public port on the organization public IP instead.'
    );
  }
  await assertOrgCanExposePublicPort(prisma, organizationId);
}
