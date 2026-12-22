import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  referencedSharedKeys,
  resolveEnvVars,
  UnresolvedResourceRefError,
  type ResourceValues
} from '../env/env-resolver';
import { PrismaService } from '../prisma/prisma.service';
import { DeploymentsService } from './deployments.service';
import type { StoredEnvVar } from './env-write-rules';
import { ProjectAccessService } from './project-access.service';
import { ResourceBindingsService } from './resource-bindings.service';

export interface EnvCopyPlan {
  env: StoredEnvVar[];
  added: string[];
  overwritten: string[];
  skippedExisting: string[];
  skippedUnconnected: string[];
  missingShared: string[];
}

function resolvesOn(entry: StoredEnvVar, resources: ResourceValues): boolean {
  try {
    resolveEnvVars([entry], [], resources);
    return true;
  } catch (e) {
    if (e instanceof UnresolvedResourceRefError) return false;
    throw e;
  }
}

export function planEnvCopy(
  source: StoredEnvVar[],
  target: StoredEnvVar[],
  opts: { overwrite: boolean; resources: ResourceValues; sharedKeys: ReadonlySet<string> }
): EnvCopyPlan {
  const next = new Map(target.map((v) => [v.key, v]));
  const plan: Omit<EnvCopyPlan, 'env'> = {
    added: [],
    overwritten: [],
    skippedExisting: [],
    skippedUnconnected: [],
    missingShared: []
  };
  for (const entry of [...source].sort((a, b) => a.key.localeCompare(b.key))) {
    const existing = next.get(entry.key);
    if (existing && !opts.overwrite) {
      plan.skippedExisting.push(entry.key);
      continue;
    }
    if (!resolvesOn(entry, opts.resources)) {
      plan.skippedUnconnected.push(entry.key);
      continue;
    }
    if ([...referencedSharedKeys([entry])].some((key) => !opts.sharedKeys.has(key))) {
      plan.missingShared.push(entry.key);
    }
    next.set(entry.key, {
      key: entry.key,
      value: entry.value,
      secret: entry.secret || Boolean(existing?.secret)
    });
    (existing ? plan.overwritten : plan.added).push(entry.key);
  }
  return { env: [...next.values()], ...plan };
}

@Injectable()
export class EnvTransferService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly deployments: DeploymentsService,
    private readonly bindings: ResourceBindingsService,
    private readonly audit: AuditService
  ) {}

  private async requireReveal(deploymentId: string, clerkId: string, userData?: any) {
    const { user, access } = await this.access.assertDeploymentView(
      deploymentId,
      clerkId,
      userData
    );
    if (!access.permissions.has('project.env.reveal')) {
      throw new ForbiddenException(
        'Only organization owners and admins can copy secret values out of an app'
      );
    }
    return user;
  }

  private async load(deploymentId: string) {
    const deployment = await this.prisma.deployment.findUnique({
      where: { id: deploymentId },
      include: { project: true }
    });
    if (!deployment) throw new NotFoundException(`Deployment ${deploymentId} not found`);
    return deployment;
  }

  async copy(
    targetId: string,
    body: { sourceDeploymentId?: unknown; overwrite?: unknown },
    clerkId: string,
    userData?: any
  ) {
    const { access } = await this.access.assertDeploymentView(targetId, clerkId, userData);
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to update deployments");
    }
    const sourceId = body.sourceDeploymentId;
    if (typeof sourceId !== 'string' || !sourceId) {
      throw new BadRequestException('sourceDeploymentId is required');
    }
    const user = await this.requireReveal(sourceId, clerkId, userData);
    if (sourceId === targetId) {
      throw new BadRequestException('The source and the target are the same deployment');
    }
    const overwrite = body.overwrite ?? false;
    if (typeof overwrite !== 'boolean') {
      throw new BadRequestException('overwrite must be true or false');
    }

    const [source, target] = await Promise.all([this.load(sourceId), this.load(targetId)]);
    const [sourceEnv, targetEnv, shared, resources] = await Promise.all([
      this.deployments.readOwnEnvVars(source.id),
      this.deployments.readOwnEnvVars(target.id),
      this.deployments.loadSharedVarsForDeployment(target.id, target.environmentId),
      this.bindings.valuesFor(target.id)
    ]);
    const { env, ...report } = planEnvCopy(sourceEnv, targetEnv, {
      overwrite,
      resources,
      sharedKeys: new Set(shared.map((v) => v.key))
    });

    const copied = [...report.added, ...report.overwritten];
    if (copied.length > 0) {
      const before = new Map(targetEnv.map((v) => [v.key, v]));
      await this.deployments.replaceEnvVars(target, user, before, env);
      void this.audit.log({
        action: 'deployment.env.copied',
        actorUserId: user.id,
        actorEmail: user.email,
        organizationId: source.project.organizationId,
        projectId: source.projectId,
        deploymentId: source.id,
        targetType: 'deployment',
        targetId: source.id,
        targetLabel: source.name,
        metadata: { copiedTo: target.id, keys: copied.join(',') }
      });
    }
    return { sourceDeploymentId: source.id, targetDeploymentId: target.id, ...report };
  }

  async export(deploymentId: string, clerkId: string, userData?: any) {
    const user = await this.requireReveal(deploymentId, clerkId, userData);
    const deployment = await this.load(deploymentId);
    const resolved = await this.deployments
      .loadResolvedEnvForDeployment(deployment.id, deployment.environmentId)
      .then((result) => result.resolved)
      .catch((e) => {
        if (e instanceof UnresolvedResourceRefError) throw new BadRequestException(e.message);
        throw e;
      });
    const env = resolved
      .map((v) => ({ key: v.key, value: v.value, secret: Boolean(v.secret) }))
      .sort((a, b) => a.key.localeCompare(b.key));
    void this.audit.log({
      action: 'deployment.env.exported',
      actorUserId: user.id,
      actorEmail: user.email,
      organizationId: deployment.project.organizationId,
      projectId: deployment.projectId,
      deploymentId: deployment.id,
      targetType: 'deployment',
      targetId: deployment.id,
      targetLabel: deployment.name,
      metadata: { keys: env.map((v) => v.key).join(',') || null }
    });
    return { deploymentId: deployment.id, env };
  }
}
