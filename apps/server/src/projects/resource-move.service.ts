import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef
} from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from './project-access.service';
import { EnvironmentsService } from './environments.service';
import { DeploymentsService } from './deployments.service';
import { DatabasesService } from './databases.service';
import {
  DatabaseOperationsService,
  findStaleDatabaseEnvDeployments,
  type StaleDatabaseDeployment
} from './database-operations.service';
import { IngressService } from './ingress.service';
import { ResourceBindingsService } from './resource-bindings.service';
import { RegistryCredentialsService } from './registry-credentials.service';
import { QuotasService } from '../quotas/quotas.service';
import { NodesService } from '../nodes/nodes.service';
import { TailscaleService } from '../tailscale/tailscale.service';
import { AuditService } from '../audit/audit.service';
import { OrgEventsService } from '../events/org-events.service';
import { SecretCryptoService } from '../crypto/secret-crypto.service';
import { K8sWorkloadService } from '../kubernetes/k8s-workload.service';
import { K8sNetworkService } from '../kubernetes/k8s-network.service';
import { ClusterRegistryService } from '../kubernetes/cluster-registry.service';
import { RegistryImagePolicyService } from '../kubernetes/registry-image-policy.service';
import { resolveEnvVars, referencedSharedKeys } from '../env/env-resolver';
import { resolvePullPolicy } from '../kubernetes/trusted-images';
import { storedDevices } from '../kubernetes/devices';
import { registryProjectOf } from '../docker/registry-project';
import { formatSlug, scrubIngress, truncateK8sName } from './projects.utils';
import {
  assertImageOwnedByProject,
  assertIngressNameFree,
  assertRepoNameFree,
  platformImageRepo
} from './image-ownership';
import { restoreBlocker } from '../kubernetes/cnpg-recovery';

type UserData = {
  email?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  imageUrl?: string;
};

export interface MoveWarning {
  code: string;
  title: string;
  detail: string;
}

export interface MovePreviewItem {
  kind: string;
  label: string;
  detail?: string;
}

export interface MovePreview {
  resource: {
    id: string;
    name: string;
    type: 'deployment' | 'database' | 'job' | 'compose_stack' | 'ingress';
  };
  sourceProject: { id: string; name: string; slug: string };
  sourceEnvironment: { id: string; name: string; slug: string; namespace: string } | null;
  destinationProject: { id: string; name: string; slug: string };
  destinationEnvironment: { id: string; name: string; slug: string; namespace: string };
  proposedName: string;
  nameCollision: boolean;
  blockers: string[];
  warnings: MoveWarning[];
  items?: MovePreviewItem[];
  registryCredentialsToCopy?: { registry: string; username: string }[];
  staleDeployments?: StaleDatabaseDeployment[];
  destinationDeployment?: {
    id: string;
    name: string;
    serviceId: string | null;
    serviceName: string | null;
    servicePort: number | null;
  };
  affectedBindings?: {
    outbound: {
      bindingName: string;
      resourceType: string;
      resourceId: string;
      resourceName: string;
    }[];
    inbound: { deploymentId: string; deploymentName: string }[];
  };
  missingSharedVars?: string[];
  quota?: {
    willExceed: boolean;
    requestedCpuMilli: number;
    requestedMemoryBytes: number;
  } | null;
}

export interface MoveInput {
  destinationProjectId: string;
  destinationEnvironmentId?: string;
  name?: string;
}

export interface IngressMoveInput {
  destinationDeploymentId: string;
  serviceId?: string;
  servicePort?: number;
}

const ACTIVE_BUILD_RUN_STATUSES = ['scheduled', 'building'];
const ACTIVE_JOB_RUN_STATUSES = ['pending', 'running'];
const ACTIVE_DB_OP_STATUSES = ['pending', 'running'];

@Injectable()
export class ResourceMoveService {
  private readonly logger = new Logger(ResourceMoveService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projectAccess: ProjectAccessService,
    private readonly environments: EnvironmentsService,
    @Inject(forwardRef(() => DeploymentsService))
    private readonly deployments: DeploymentsService,
    @Inject(forwardRef(() => DatabasesService))
    private readonly databases: DatabasesService,
    private readonly dbOperations: DatabaseOperationsService,
    private readonly ingress: IngressService,
    private readonly resourceBindings: ResourceBindingsService,
    private readonly registryCredentials: RegistryCredentialsService,
    @Inject(forwardRef(() => QuotasService))
    private readonly quotas: QuotasService,
    @Inject(forwardRef(() => NodesService))
    private readonly nodes: NodesService,
    private readonly tailscale: TailscaleService,
    private readonly audit: AuditService,
    private readonly orgEvents: OrgEventsService,
    private readonly crypto: SecretCryptoService,
    private readonly k8sWorkload: K8sWorkloadService,
    private readonly k8sNetwork: K8sNetworkService,
    private readonly registry: ClusterRegistryService,
    @Optional() private readonly registryImagePolicy?: RegistryImagePolicyService,
    private readonly moduleRef?: ModuleRef
  ) {}

  private async resolveDestination(
    sourceProject: { id: string; organizationId: string },
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ) {
    const destProjectId = String(input.destinationProjectId ?? '').trim();
    if (!destProjectId) {
      throw new BadRequestException('destinationProjectId is required');
    }

    const destProject = await this.prisma.project.findUnique({
      where: { id: destProjectId },
      include: {
        organization: { select: { id: true, name: true, slug: true, databasePublicIp: true } }
      }
    });
    if (!destProject || destProject.organizationId !== sourceProject.organizationId) {
      throw new NotFoundException('Destination project not found');
    }

    const { access: destAccess } = await this.projectAccess.assertProjectView(
      destProject.id,
      clerkId,
      userData
    );
    if (!destAccess.canEdit) {
      throw new ForbiddenException(
        "Your role doesn't allow you to move resources into that project"
      );
    }

    const destEnv = await this.environments.resolveEnvironment(
      destProject.id,
      input.destinationEnvironmentId?.trim() || undefined
    );

    return { destProject, destEnv };
  }

  private async checkClusterMatch(
    sourceNamespace: string,
    destClusterId: string
  ): Promise<string | null> {
    const sourceEnv = await this.prisma.environment.findUnique({
      where: { namespace: sourceNamespace },
      select: { clusterId: true }
    });
    const sourceCluster = sourceEnv?.clusterId ?? (await this.registry.clusterOf(sourceNamespace));
    if (sourceCluster === destClusterId) return null;
    return `This resource runs on the ${this.registry.name(sourceCluster)} cluster and the destination environment is on ${this.registry.name(destClusterId)}. Moving between clusters isn't supported.`;
  }

  private async checkDestinationQuota(
    sourceProject: { id: string; ownerId: string | null },
    destProject: { id: string; organizationId: string; ownerId: string | null },
    cpuMilli: number,
    memoryBytes: number,
    pods: number
  ): Promise<{
    willExceed: boolean;
    requestedCpuMilli: number;
    requestedMemoryBytes: number;
  } | null> {
    if (sourceProject.id === destProject.id) return null;
    let willExceed = false;
    try {
      await this.quotas.enforceProjectCapForNewPod(destProject.id, {
        cpuMilli,
        memoryBytes,
        pods
      });
    } catch {
      willExceed = true;
    }
    if (!willExceed && sourceProject.ownerId !== destProject.ownerId && destProject.ownerId) {
      try {
        await this.quotas.enforceMemberAllowanceForNewPod(
          destProject.organizationId,
          destProject.ownerId,
          { cpuMilli, memoryBytes }
        );
      } catch {
        willExceed = true;
      }
    }
    return {
      willExceed,
      requestedCpuMilli: cpuMilli,
      requestedMemoryBytes: memoryBytes
    };
  }

  private async loadDeploymentForMove(deploymentId: string) {
    const deployment = await this.prisma.deployment.findUnique({
      where: { id: deploymentId },
      include: {
        project: {
          include: {
            organization: { select: { id: true, name: true, slug: true } }
          }
        },
        environment: true,
        services: {
          include: { ports: true },
          orderBy: { createdAt: 'asc' }
        },
        ingresses: {
          orderBy: { createdAt: 'asc' }
        },
        volumes: true,
        envVars: true,
        resourceBindings: true,
        imageHistory: { select: { image: true } }
      }
    });
    if (!deployment) throw new NotFoundException(`Deployment ${deploymentId} not found`);
    return deployment;
  }

  private async planDeploymentMove(
    deployment: Awaited<ReturnType<ResourceMoveService['loadDeploymentForMove']>>,
    destProject: {
      id: string;
      name: string;
      slug: string;
      namespace: string;
      organizationId: string;
      ownerId: string | null;
      organization: { id: string; name: string; slug: string };
    },
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    requestedName?: string,
    opts?: { fromComposeStack?: boolean; movingDeploymentIds?: Set<string> }
  ): Promise<MovePreview> {
    if (deployment.projectId === destProject.id && deployment.environmentId === destEnv.id) {
      throw new BadRequestException('This app is already in that project and environment');
    }

    const blockers: string[] = [];
    const warnings: MoveWarning[] = [];

    const clusterBlocker = await this.checkClusterMatch(deployment.namespace, destEnv.clusterId);
    if (clusterBlocker) blockers.push(clusterBlocker);

    if (deployment.composeStackId && !opts?.fromComposeStack) {
      blockers.push('A compose file manages this app. Move its compose stack instead.');
    }

    const activeBuildRun = await this.prisma.buildRun.findFirst({
      where: { deploymentId: deployment.id, status: { in: ACTIVE_BUILD_RUN_STATUSES } },
      select: { id: true }
    });
    if (deployment.buildStatus === 'building' || activeBuildRun) {
      blockers.push('A build is currently running. Wait for it to finish or cancel it first.');
    }

    const pvcVolumes = deployment.volumes.filter((v) => v.type === 'pvc');
    if (pvcVolumes.length > 0) {
      blockers.push(
        `This app has ${pvcVolumes.length === 1 ? 'a persistent volume' : `${pvcVolumes.length} persistent volumes`}, which Kubernetes ties to its current namespace. Back up the data and detach ${pvcVolumes.length === 1 ? 'it' : 'them'} before moving.`
      );
    }

    const proposedName = formatSlug((requestedName ?? '').trim() || deployment.name);
    if (!proposedName) {
      throw new BadRequestException("App name can't be empty");
    }

    let nameCollision = false;
    const sameNameInDest = await this.prisma.deployment.findFirst({
      where: {
        environmentId: destEnv.id,
        name: proposedName,
        id: { not: deployment.id }
      },
      select: { id: true }
    });
    if (sameNameInDest) {
      nameCollision = true;
    } else {
      try {
        await assertIngressNameFree(this.prisma, destEnv.namespace, proposedName, destProject.id);
        await assertRepoNameFree(this.prisma, destProject.namespace, proposedName, destProject.id);
      } catch {
        nameCollision = true;
      }
    }

    const serviceNames = deployment.services.map((s, idx) =>
      idx === 0 && s.name === deployment.name ? proposedName : s.name
    );
    if (!nameCollision && serviceNames.length > 0) {
      const serviceClash = await this.prisma.service.findFirst({
        where: {
          name: { in: serviceNames },
          deployment: {
            namespace: destEnv.namespace,
            id: { not: deployment.id }
          }
        },
        select: { name: true }
      });
      if (serviceClash) {
        nameCollision = true;
      }
    }

    if (nameCollision) {
      blockers.push(
        `An app or service named "${proposedName}" already exists in ${destProject.name}.`
      );
    }

    if (deployment.image && !deployment.stopped) {
      warnings.push({
        code: 'brief_restart',
        title: 'Brief restart during move',
        detail: `Pods will start in ${destProject.name}'s namespace before the old pods are removed.`
      });
    }

    if (deployment.services.length > 0) {
      warnings.push({
        code: 'internal_hostname',
        title: 'Internal address changes',
        detail: `In-cluster traffic shifts from ${deployment.namespace}.svc.cluster.local to ${destEnv.namespace}.svc.cluster.local.`
      });
    }

    const siblingIds = opts?.movingDeploymentIds ?? new Set([deployment.id]);
    const outboundBindings: NonNullable<MovePreview['affectedBindings']>['outbound'] = [];
    if (deployment.resourceBindings.length > 0) {
      const dbIds = deployment.resourceBindings
        .filter((b) => b.resourceType === 'database')
        .map((b) => b.resourceId);
      const depIds = deployment.resourceBindings
        .filter((b) => b.resourceType === 'deployment')
        .map((b) => b.resourceId);
      const [dbs, deps] = await Promise.all([
        dbIds.length
          ? this.prisma.database.findMany({
              where: { id: { in: dbIds } },
              select: { id: true, name: true, projectId: true }
            })
          : ([] as { id: string; name: string; projectId: string }[]),
        depIds.length
          ? this.prisma.deployment.findMany({
              where: { id: { in: depIds } },
              select: { id: true, name: true, displayName: true, projectId: true }
            })
          : ([] as { id: string; name: string; displayName: string | null; projectId: string }[])
      ]);
      const dbMap = new Map(dbs.map((d) => [d.id, d]));
      const depMap = new Map(deps.map((d) => [d.id, d]));
      for (const b of deployment.resourceBindings) {
        if (b.resourceType === 'database') {
          const db = dbMap.get(b.resourceId);
          if (db && db.projectId !== destProject.id) {
            outboundBindings.push({
              bindingName: b.name,
              resourceType: 'database',
              resourceId: db.id,
              resourceName: db.name
            });
          }
        } else {
          const dep = depMap.get(b.resourceId);
          if (dep && dep.projectId !== destProject.id && !siblingIds.has(dep.id)) {
            outboundBindings.push({
              bindingName: b.name,
              resourceType: 'deployment',
              resourceId: dep.id,
              resourceName: dep.displayName ?? dep.name
            });
          }
        }
      }
    }

    const inboundRows = await this.prisma.resourceBinding.findMany({
      where: { resourceType: 'deployment', resourceId: deployment.id },
      select: {
        deployment: { select: { id: true, name: true, displayName: true, projectId: true } }
      }
    });
    const inboundBindings = inboundRows
      .filter((r) => r.deployment.projectId !== destProject.id && !siblingIds.has(r.deployment.id))
      .map((r) => ({
        deploymentId: r.deployment.id,
        deploymentName: r.deployment.displayName ?? r.deployment.name
      }));

    if (outboundBindings.length > 0) {
      warnings.push({
        code: 'outbound_bindings',
        title: 'Connected resources stay behind',
        detail: `${outboundBindings.map((b) => b.resourceName).join(', ')} remain in ${deployment.project.name} and won't be reachable privately until moved to ${destProject.name} too.`
      });
    }

    if (inboundBindings.length > 0) {
      warnings.push({
        code: 'inbound_bindings',
        title: 'Other apps connect to this app',
        detail: `${inboundBindings.map((b) => b.deploymentName).join(', ')} in ${deployment.project.name} reference this app and will lose private access until moved too.`
      });
    }

    const decryptedVars = deployment.envVars.map((v) => this.crypto.maybeDecrypt(v));
    const referencedShared = referencedSharedKeys(decryptedVars);
    let missingSharedVars: string[] = [];
    if (referencedShared.size > 0) {
      const destShared = await this.prisma.environmentSharedVar.findMany({
        where: { environmentId: destEnv.id },
        select: { key: true }
      });
      const destKeys = new Set(destShared.map((v) => v.key));
      missingSharedVars = [...referencedShared].filter((k) => !destKeys.has(k)).sort();
      if (missingSharedVars.length > 0) {
        warnings.push({
          code: 'missing_shared_vars',
          title: 'Missing shared variables',
          detail: `${destEnv.name} in ${destProject.name} doesn't define ${missingSharedVars.join(', ')}. Add them there or update this app's environment variables.`
        });
      }
    }

    const referencingJobs = await this.prisma.jobStep.findMany({
      where: {
        deploymentId: deployment.id,
        job: { projectId: { not: destProject.id } }
      },
      select: { job: { select: { id: true, name: true } } }
    });
    const uniqueJobNames = [...new Set(referencingJobs.map((r) => r.job.name))];
    if (uniqueJobNames.length > 0) {
      warnings.push({
        code: 'referencing_jobs',
        title: 'Jobs reference this app',
        detail: `${uniqueJobNames.join(', ')} in ${deployment.project.name} run steps using this app. Move those jobs too if they should stay together.`
      });
    }

    const registryCredentialsToCopy: { registry: string; username: string }[] = [];
    if (deployment.projectId !== destProject.id && this.prisma.registryCredential?.findMany) {
      const [srcCreds, destCreds] = await Promise.all([
        this.prisma.registryCredential.findMany({
          where: { projectId: deployment.projectId },
          select: { registry: true, username: true },
          orderBy: { registry: 'asc' }
        }),
        this.prisma.registryCredential.findMany({
          where: { projectId: destProject.id },
          select: { registry: true, username: true }
        })
      ]);
      const destCredMap = new Map(destCreds.map((c) => [c.registry, c.username]));
      for (const cred of srcCreds) {
        const existingUser = destCredMap.get(cred.registry);
        if (existingUser === undefined) {
          registryCredentialsToCopy.push({ registry: cred.registry, username: cred.username });
        } else if (existingUser !== cred.username) {
          warnings.push({
            code: 'registry_credential_exists',
            title: `${cred.registry} credential already exists in ${destProject.name}`,
            detail: `${destProject.name} already configures ${cred.registry} as ${existingUser}; the existing destination credential will be kept.`
          });
        }
      }
    }

    const sizing = await this.quotas.resolvePodResources(
      destProject.id,
      {
        cpuRequestMilli: deployment.cpuRequestMilli,
        memoryRequestBytes:
          deployment.memoryRequestBytes != null ? Number(deployment.memoryRequestBytes) : null
      },
      deployment.image
    );
    const replicas = deployment.stopped ? 0 : Math.max(1, deployment.replicas ?? 1);
    const quota = await this.checkDestinationQuota(
      deployment.project,
      destProject,
      sizing.cpuMilli * replicas,
      sizing.memoryBytes * replicas,
      replicas
    );
    if (quota?.willExceed) {
      warnings.push({
        code: 'quota_exceeded',
        title: `Over ${destProject.name}'s quota`,
        detail: 'Moving this app will exceed the destination project cap or owner allowance.'
      });
    }

    const items: MovePreviewItem[] = [];
    if (deployment.githubRepo) {
      items.push({
        kind: 'build_source',
        label: `GitHub ${deployment.githubRepo}`,
        detail: deployment.githubBranch ? `branch ${deployment.githubBranch}` : undefined
      });
    } else if (deployment.image) {
      items.push({ kind: 'image', label: deployment.image });
    }
    const secretCount = deployment.envVars.filter((v) => v.secret).length;
    if (deployment.envVars.length > 0) {
      items.push({
        kind: 'env',
        label: `${deployment.envVars.length} environment ${deployment.envVars.length === 1 ? 'variable' : 'variables'}`,
        detail:
          secretCount > 0
            ? `includes ${secretCount} ${secretCount === 1 ? 'secret' : 'secrets'}`
            : undefined
      });
    }
    items.push({
      kind: 'resources',
      label: `${sizing.cpuMilli}m CPU, ${Math.round(sizing.memoryBytes / (1024 * 1024))}Mi memory`,
      detail: deployment.stopped
        ? 'stopped (0 replicas)'
        : `${replicas} ${replicas === 1 ? 'replica' : 'replicas'}`
    });
    if (deployment.healthCheckEnabled) {
      items.push({
        kind: 'health_check',
        label: `Health check (${deployment.healthCheckType})`,
        detail: deployment.healthCheckPath
          ? `${deployment.healthCheckPath}${deployment.healthCheckPort ? `:${deployment.healthCheckPort}` : ''}`
          : undefined
      });
    }
    if (deployment.autoDeployEnabled) {
      items.push({
        kind: 'auto_deploy',
        label: 'Auto-deploy',
        detail: deployment.autoDeployBranch || deployment.githubBranch || undefined
      });
    }
    for (const ing of deployment.ingresses) {
      items.push({
        kind: 'domain',
        label: `${ing.host}${ing.path && ing.path !== '/' ? ing.path : ''}`,
        detail: ing.tlsSecretName ? 'TLS, zero-downtime' : 'zero-downtime'
      });
    }
    for (const cred of registryCredentialsToCopy) {
      items.push({
        kind: 'registry_credential',
        label: `Copy registry credential ${cred.registry}`,
        detail: `user ${cred.username}`
      });
    }

    return {
      resource: {
        id: deployment.id,
        name: deployment.displayName ?? deployment.name,
        type: 'deployment'
      },
      sourceProject: {
        id: deployment.project.id,
        name: deployment.project.name,
        slug: deployment.project.slug
      },
      sourceEnvironment: deployment.environment
        ? {
            id: deployment.environment.id,
            name: deployment.environment.name,
            slug: deployment.environment.slug,
            namespace: deployment.environment.namespace
          }
        : null,
      destinationProject: {
        id: destProject.id,
        name: destProject.name,
        slug: destProject.slug
      },
      destinationEnvironment: {
        id: destEnv.id,
        name: destEnv.name,
        slug: destEnv.slug,
        namespace: destEnv.namespace
      },
      proposedName,
      nameCollision,
      blockers,
      warnings,
      items,
      registryCredentialsToCopy,
      affectedBindings: { outbound: outboundBindings, inbound: inboundBindings },
      missingSharedVars,
      quota
    };
  }

  async previewDeploymentMove(
    deploymentId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
    const { access } = await this.projectAccess.assertDeploymentView(
      deploymentId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this app");
    }
    const deployment = await this.loadDeploymentForMove(deploymentId);
    const { destProject, destEnv } = await this.resolveDestination(
      deployment.project,
      input,
      clerkId,
      userData
    );
    return this.planDeploymentMove(deployment, destProject, destEnv, input.name);
  }

  private async executeDeploymentMove(
    deployment: Awaited<ReturnType<ResourceMoveService['loadDeploymentForMove']>>,
    destProject: {
      id: string;
      name: string;
      slug: string;
      namespace: string;
      organizationId: string;
      ownerId: string | null;
      organization: {
        id: string;
        name: string;
        slug: string;
        databasePublicIp?: string | null;
      };
    },
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    proposedName: string,
    user: { id: string; email?: string | null }
  ) {
    const srcNs = deployment.namespace;
    const destNs = destEnv.namespace;
    const oldName = deployment.name;
    const oldProjectId = deployment.projectId;
    const oldEnvId = deployment.environmentId;

    const copiedRegistryCredentials: string[] = [];
    if (oldProjectId !== destProject.id && this.prisma.registryCredential?.findMany) {
      const [srcCreds, destCreds] = await Promise.all([
        this.prisma.registryCredential.findMany({
          where: { projectId: oldProjectId },
          select: { registry: true, username: true, password: true }
        }),
        this.prisma.registryCredential.findMany({
          where: { projectId: destProject.id },
          select: { registry: true }
        })
      ]);
      const destSet = new Set(destCreds.map((c) => c.registry));
      const missing = srcCreds.filter((c) => !destSet.has(c.registry));
      if (missing.length > 0) {
        await this.prisma.registryCredential.createMany({
          data: missing.map((c) => ({
            projectId: destProject.id,
            registry: c.registry,
            username: c.username,
            password: c.password,
            createdBy: user.id
          })),
          skipDuplicates: true
        });
        for (const c of missing) copiedRegistryCredentials.push(c.registry);
        await this.registryCredentials
          .syncProject(destProject.id)
          .catch((e) =>
            this.logger.warn(`registry syncProject(${destProject.id}) failed: ${e?.message ?? e}`)
          );
      }
    }

    await this.registryCredentials
      .syncNamespace(destProject.id, destNs)
      .catch((e) => this.logger.warn(`registry sync for ${destNs} failed: ${e?.message ?? e}`));
    await this.quotas
      .applyProjectQuota(destProject.id)
      .catch((e) => this.logger.warn(`applyProjectQuota failed: ${e?.message ?? e}`));

    const regProject = registryProjectOf(this.registry, destEnv.clusterId);
    const platformRepos = [deployment.image, ...deployment.imageHistory.map((h) => h.image)]
      .filter((img): img is string => Boolean(img))
      .map((img) => platformImageRepo(img, regProject))
      .filter((repo): repo is string => Boolean(repo));
    if (platformRepos.length > 0 && this.registryImagePolicy) {
      await this.registryImagePolicy
        .allowReposInNamespace(destNs, platformRepos)
        .catch((e) =>
          this.logger.warn(`allowReposInNamespace(${destNs}) failed: ${e?.message ?? e}`)
        );
    }

    const primaryService = deployment.services[0] ?? null;
    const renamePrimaryService = Boolean(
      primaryService && proposedName !== oldName && primaryService.name === oldName
    );
    const serviceNameFor = (svc: { id: string; name: string }) =>
      renamePrimaryService && primaryService && svc.id === primaryService.id
        ? proposedName
        : svc.name;

    const createdAdditionalServices: string[] = [];
    let createdWorkloadInDest = false;

    if (deployment.image) {
      const ownEnv = deployment.envVars.map((v) => this.crypto.maybeDecrypt(v));
      const sharedRows = await this.prisma.environmentSharedVar.findMany({
        where: { environmentId: destEnv.id },
        select: { key: true, value: true, secret: true }
      });
      const sharedVars = sharedRows.map((v) => this.crypto.maybeDecrypt(v));
      const resources = await this.resourceBindings.valuesFor(deployment.id);
      const { resolved: resolvedEnv } = resolveEnvVars(ownEnv, sharedVars, resources);

      const placement = await this.deployments.resolvePlacementForProject(destProject.id, destNs);
      const pool = await this.nodes.resolvePool(deployment.nodePoolId ?? null, {
        namespace: destNs
      });
      const placementOverride = this.nodes.toPlacementOverride(
        deployment.placementOverride ?? null
      );
      const podResources = await this.quotas.podSizing(
        destProject.id,
        {
          cpuRequestMilli: deployment.cpuRequestMilli,
          memoryRequestBytes:
            deployment.memoryRequestBytes != null ? Number(deployment.memoryRequestBytes) : null
        },
        deployment.image
      );
      const healthCheck = await this.deployments.loadHealthCheckOptions(deployment.id);
      const startArgs = await this.deployments.loadStartArgs(deployment.id);
      const imagePullSecrets = await this.registryCredentials.pullSecretsFor(
        destProject.id,
        deployment.image
      );

      const primaryPorts = primaryService
        ? primaryService.ports.length > 0
          ? primaryService.ports.map((p) => ({
              name: p.name ?? undefined,
              containerPort: p.targetPort,
              servicePort: p.port,
              protocol: p.protocol
            }))
          : [
              {
                name: 'http',
                containerPort: primaryService.targetPort,
                servicePort: primaryService.port,
                protocol: primaryService.protocol
              }
            ]
        : [];

      const volumes = deployment.volumes
        .filter((v) => v.type !== 'pvc')
        .map((v) => ({
          name: v.name,
          type: v.type as 'emptyDir' | 'hostPath',
          mountPath: v.mountPath,
          hostPath: v.hostPath ?? undefined,
          readOnly: v.readOnly
        }));

      try {
        await this.k8sWorkload.createDeployment({
          namespace: destNs,
          name: proposedName,
          image: deployment.image,
          args: startArgs,
          replicas: deployment.stopped ? 0 : deployment.replicas,
          ports: primaryPorts,
          env: resolvedEnv,
          serviceType: primaryService?.type === 'external' ? 'NodePort' : 'ClusterIP',
          volumes,
          allowedNodes: placement.allowedNodes,
          deniedNodes: placement.deniedNodes,
          pool,
          placementOverride,
          resources: podResources,
          deployStrategy: deployment.deployStrategy === 'recreate' ? 'recreate' : 'rollingUpdate',
          imagePullPolicy: resolvePullPolicy(deployment.imagePullPolicy, deployment.image),
          imagePullSecrets,
          pdbMinAvailable: deployment.pdbMinAvailable,
          devices: storedDevices(deployment.devices),
          healthCheck
        });
        createdWorkloadInDest = true;

        for (const extraSvc of deployment.services.slice(1)) {
          const svcPorts =
            extraSvc.ports.length > 0
              ? extraSvc.ports.map((p) => ({
                  name: p.name ?? undefined,
                  containerPort: p.targetPort,
                  servicePort: p.port,
                  protocol: p.protocol
                }))
              : [
                  {
                    name: 'http',
                    containerPort: extraSvc.targetPort,
                    servicePort: extraSvc.port,
                    protocol: extraSvc.protocol
                  }
                ];
          const extraName = serviceNameFor(extraSvc);
          await this.k8sNetwork.createDeploymentService({
            namespace: destNs,
            deploymentName: proposedName,
            serviceName: extraName,
            ports: svcPorts,
            type: extraSvc.type === 'external' ? 'NodePort' : 'ClusterIP'
          });
          createdAdditionalServices.push(extraName);
        }
      } catch (err) {
        for (const extraName of createdAdditionalServices) {
          await this.k8sNetwork.deleteService(destNs, extraName).catch(() => {});
        }
        if (createdWorkloadInDest) {
          await this.k8sWorkload.deleteDeployment(proposedName, destNs).catch(() => {});
          await this.k8sNetwork.deleteService(destNs, proposedName).catch(() => {});
        }
        throw err;
      }
    }

    const publicPorts = deployment.services.flatMap((s) =>
      s.ports.filter((p) => p.publicEnabled).map((p) => ({ service: s, port: p }))
    );
    if (publicPorts.length > 0) {
      await this.k8sNetwork
        .unexposeAllDeploymentPortsPublic(srcNs, oldName)
        .catch((e) =>
          this.logger.warn(`unexpose public ports in ${srcNs} failed: ${e?.message ?? e}`)
        );
      await this.k8sNetwork.deletePublicDeploymentNetworkPolicy(srcNs, oldName).catch(() => {});
    }

    const ingressPlan: {
      id: string;
      name: string;
      newName: string;
      host: string;
      path: string;
      pathType: string;
      tlsSecretName: string | null;
      tlsHosts: string[];
      ingressClass: string | null;
      entrypoints: string[];
      annotations: unknown;
      protectionMode: (typeof deployment.ingresses)[number]['protectionMode'];
      redirectTarget: string | null;
      servicePort: number | null;
      serviceName: string | null;
    }[] = [];

    const serviceById = new Map(deployment.services.map((s) => [s.id, s]));
    const renamedIngresses = new Map<string, string>();
    for (const ing of deployment.ingresses) {
      let newIngName = renamedIngresses.get(ing.name);
      if (!newIngName) {
        newIngName = ing.name;
        let counter = 1;
        while (true) {
          const clash = await this.prisma.ingress.findFirst({
            where: {
              namespace: destNs,
              name: newIngName,
              deploymentId: { not: deployment.id }
            },
            select: { id: true }
          });
          if (!clash) break;
          newIngName = truncateK8sName(`${ing.name}-${counter++}`);
        }
        renamedIngresses.set(ing.name, newIngName);
      }
      const svc = ing.serviceId ? serviceById.get(ing.serviceId) : primaryService;
      ingressPlan.push({
        id: ing.id,
        name: ing.name,
        newName: newIngName,
        host: ing.host,
        path: ing.path,
        pathType: ing.pathType,
        tlsSecretName: ing.tlsSecretName,
        tlsHosts: ing.tlsHosts,
        ingressClass: ing.ingressClass,
        entrypoints: ing.entrypoints,
        annotations: ing.annotations,
        protectionMode: ing.protectionMode,
        redirectTarget: ing.redirectTarget,
        servicePort: ing.servicePort ?? svc?.port ?? null,
        serviceName: svc ? serviceNameFor(svc) : null
      });
    }

    for (const ing of ingressPlan) {
      if (ing.tlsSecretName) {
        await this.k8sNetwork
          .copySecretIfExists(srcNs, ing.tlsSecretName, destNs, ing.tlsSecretName)
          .catch(() => {});
      }
    }

    const createdDestIngressNames = [...new Set(ingressPlan.map((i) => i.newName))];
    try {
      await this.ingress.recreateIngressesInNamespace(srcNs, destNs, ingressPlan);
    } catch (err) {
      if (destNs !== srcNs) {
        for (const ingName of createdDestIngressNames) {
          await this.k8sNetwork.deleteIngress(destNs, ingName).catch(() => {});
        }
      }
      for (const extraName of createdAdditionalServices) {
        await this.k8sNetwork.deleteService(destNs, extraName).catch(() => {});
      }
      if (createdWorkloadInDest) {
        await this.k8sWorkload.deleteDeployment(proposedName, destNs).catch(() => {});
        await this.k8sNetwork.deleteService(destNs, proposedName).catch(() => {});
      }
      throw err;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.deployment.update({
        where: { id: deployment.id },
        data: {
          projectId: destProject.id,
          environmentId: destEnv.id,
          namespace: destNs,
          name: proposedName,
          templateInstanceId: null,
          envObservedHash: null,
          envConflicts: Prisma.DbNull
        }
      });

      if (renamePrimaryService && primaryService) {
        await tx.service.update({
          where: { id: primaryService.id },
          data: { name: proposedName }
        });
      }

      for (const ing of ingressPlan) {
        await tx.ingress.update({
          where: { id: ing.id },
          data: {
            projectId: destProject.id,
            environmentId: destEnv.id,
            namespace: destNs,
            name: ing.newName
          }
        });
      }

      await tx.pod.deleteMany({ where: { deploymentId: deployment.id } });
      await tx.k8sWorkload.deleteMany({ where: { deploymentId: deployment.id } });
      await tx.deploymentCrashState.deleteMany({ where: { deploymentId: deployment.id } });
      await tx.k8sObject.deleteMany({
        where: { deploymentId: deployment.id, namespace: srcNs }
      });
    });

    const newIngressKeySet = new Set(createdDestIngressNames.map((n) => `${destNs}/${n}`));
    const oldIngressNames = [...new Set(deployment.ingresses.map((i) => i.name))];
    for (const ingName of oldIngressNames) {
      if (newIngressKeySet.has(`${srcNs}/${ingName}`)) continue;
      await this.k8sNetwork.deleteIngress(srcNs, ingName).catch((e) => {
        this.logger.warn(`delete old ingress ${srcNs}/${ingName} failed: ${e?.message ?? e}`);
      });
    }

    if (publicPorts.length > 0 && deployment.image) {
      const loadBalancerIp = await this.deployments.publicIpFor(
        destNs,
        destProject.organization?.databasePublicIp
      );
      if (loadBalancerIp) {
        for (const { port } of publicPorts) {
          if (!port.publicPort) continue;
          await this.k8sNetwork
            .exposeDeploymentPortPublic({
              namespace: destNs,
              deploymentName: proposedName,
              loadBalancerIp,
              targetPort: port.targetPort,
              protocol: port.protocol,
              publicPort: port.publicPort,
              preserveClientIp: port.preserveClientIp
            })
            .catch((e) =>
              this.logger.warn(
                `re-expose public port ${port.publicPort} in ${destNs} failed: ${e?.message ?? e}`
              )
            );
        }
      }
      await this.k8sNetwork
        .upsertPublicDeploymentNetworkPolicy(
          destNs,
          proposedName,
          publicPorts.map((entry) => ({
            port: entry.port.targetPort,
            protocol: entry.port.protocol
          }))
        )
        .catch(() => {});
    }

    if (deployment.tailscaleExposed) {
      await this.tailscale
        .cleanupDeployment({
          id: deployment.id,
          name: oldName,
          namespace: srcNs,
          tailscaleExposed: true
        })
        .catch(() => {});
      const exposeUserId = deployment.tailscaleExposedBy || user.id;
      await this.tailscale
        .exposeDeployment(deployment.id, exposeUserId)
        .catch((e) =>
          this.logger.warn(`Tailscale re-expose in ${destNs} failed: ${e?.message ?? e}`)
        );
    }

    for (const svc of deployment.services) {
      await this.k8sNetwork.deleteService(srcNs, svc.name).catch(() => {});
    }
    await this.k8sWorkload.deleteDeployment(oldName, srcNs).catch(() => {});

    await this.deployments.reapplyEnvForResource('deployment', deployment.id).catch(() => {});

    if (oldProjectId !== destProject.id) {
      await this.quotas.applyProjectQuota(oldProjectId).catch(() => {});
    }

    if (platformRepos.length > 0 && this.registryImagePolicy) {
      void this.registryImagePolicy.reconcile().catch(() => {});
    }

    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'deployment.changed',
      id: deployment.id,
      projectId: destProject.id
    });
    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'project.changed',
      id: destProject.id,
      projectId: destProject.id
    });
    if (oldProjectId !== destProject.id) {
      this.orgEvents.emit({
        organizationId: destProject.organizationId,
        type: 'deployment.changed',
        id: deployment.id,
        projectId: oldProjectId,
        payload: { movedToProjectId: destProject.id }
      });
      this.orgEvents.emit({
        organizationId: destProject.organizationId,
        type: 'project.changed',
        id: oldProjectId,
        projectId: oldProjectId
      });
    }

    void this.audit.log({
      action: 'deployment.moved',
      actorUserId: user.id,
      actorEmail: user.email ?? undefined,
      organizationId: destProject.organizationId,
      projectId: destProject.id,
      deploymentId: deployment.id,
      targetType: 'deployment',
      targetId: deployment.id,
      targetLabel: proposedName,
      metadata: {
        fromProjectId: oldProjectId,
        toProjectId: destProject.id,
        fromEnvironmentId: oldEnvId,
        toEnvironmentId: destEnv.id,
        fromNamespace: srcNs,
        toNamespace: destNs,
        oldName,
        newName: proposedName
      }
    });

    return {
      id: deployment.id,
      name: proposedName,
      projectId: destProject.id,
      projectSlug: destProject.slug,
      environmentId: destEnv.id,
      namespace: destNs,
      organizationSlug: destProject.organization.slug,
      copiedRegistryCredentials
    };
  }

  async moveDeployment(
    deploymentId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ) {
    const { user, access } = await this.projectAccess.assertDeploymentView(
      deploymentId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this app");
    }
    const deployment = await this.loadDeploymentForMove(deploymentId);
    const { destProject, destEnv } = await this.resolveDestination(
      deployment.project,
      input,
      clerkId,
      userData
    );
    const plan = await this.planDeploymentMove(deployment, destProject, destEnv, input.name);
    if (plan.blockers.length > 0) {
      throw new BadRequestException(plan.blockers[0]);
    }
    return this.executeDeploymentMove(deployment, destProject, destEnv, plan.proposedName, user);
  }

  private async loadDatabaseForMove(databaseId: string) {
    const database = await this.prisma.database.findUnique({
      where: { id: databaseId },
      include: {
        project: {
          include: {
            organization: {
              omit: { backupR2AccessKey: false, backupR2SecretKey: false }
            }
          }
        },
        environment: true
      }
    });
    if (!database) throw new NotFoundException(`Database ${databaseId} not found`);
    return database;
  }

  private async planDatabaseMove(
    database: Awaited<ReturnType<ResourceMoveService['loadDatabaseForMove']>>,
    destProject: {
      id: string;
      name: string;
      slug: string;
      namespace: string;
      organizationId: string;
      ownerId: string | null;
      organization: { id: string; name: string; slug: string };
    },
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    requestedName?: string
  ): Promise<MovePreview> {
    if (database.projectId === destProject.id && database.environmentId === destEnv.id) {
      throw new BadRequestException('This database is already in that project and environment');
    }

    const blockers: string[] = [];
    const warnings: MoveWarning[] = [];

    if (database.namespace) {
      const clusterBlocker = await this.checkClusterMatch(database.namespace, destEnv.clusterId);
      if (clusterBlocker) blockers.push(clusterBlocker);
    }

    const activeOp = await this.prisma.databaseOperation.findFirst({
      where: { databaseId: database.id, status: { in: ACTIVE_DB_OP_STATUSES } },
      select: { id: true, kind: true }
    });
    if (activeOp) {
      blockers.push(
        'Another operation is already running on this database. Wait for it to finish first.'
      );
    }

    if (database.mode === 'container') {
      blockers.push("Legacy container databases can't be moved between projects.");
    } else if (database.mode === 'cnpg') {
      if (database.status !== 'ready') {
        if (database.status === 'stopped') {
          const backups = await this.prisma.databaseBackup.findMany({
            where: { databaseId: database.id },
            select: { barmanId: true, status: true, endLsn: true, completedAt: true, id: true }
          });
          const hasR2 = this.databases.hasBackupStorage(database.project.organization);
          const backupBlocker = hasR2
            ? restoreBlocker({ type: 'latest' }, backups)
            : 'No backup storage';
          if (backupBlocker) {
            blockers.push(
              'Start this database before moving it (no backup is available to move it while stopped).'
            );
          }
        } else {
          blockers.push('This database must be running and healthy before moving it.');
        }
      }
    }

    const proposedName = (requestedName ?? '').trim() || database.name;
    if (!proposedName) {
      throw new BadRequestException("Database name can't be empty");
    }

    const clash = await this.prisma.database.findFirst({
      where: {
        environmentId: destEnv.id,
        name: proposedName,
        id: { not: database.id }
      },
      select: { id: true }
    });
    const nameCollision = Boolean(clash);
    if (nameCollision) {
      blockers.push(`A database named "${proposedName}" already exists in ${destProject.name}.`);
    }

    if (database.mode === 'cnpg') {
      warnings.push({
        code: 'cnpg_clone_cutover',
        title: 'Cloned into a new Postgres cluster',
        detail: `Orchard will copy the data into ${destProject.name}'s namespace, cut over once ready, and remove the old cluster. The internal hostname will change.`
      });
    }

    const boundRows = await this.prisma.resourceBinding.findMany({
      where: { resourceType: 'database', resourceId: database.id },
      select: {
        deployment: { select: { id: true, name: true, displayName: true, projectId: true } }
      }
    });
    const inboundBindings = boundRows
      .filter((r) => r.deployment.projectId !== destProject.id)
      .map((r) => ({
        deploymentId: r.deployment.id,
        deploymentName: r.deployment.displayName ?? r.deployment.name
      }));
    if (inboundBindings.length > 0 && database.mode === 'cnpg') {
      warnings.push({
        code: 'inbound_bindings',
        title: 'Apps in the current project connect here',
        detail: `${inboundBindings.map((b) => b.deploymentName).join(', ')} will lose private access until they are moved to ${destProject.name} too.`
      });
    }

    const staleDeployments =
      database.mode === 'cnpg'
        ? await findStaleDatabaseEnvDeployments(this.prisma, this.crypto, {
            organizationId: database.project.organizationId,
            oldHost: database.host,
            oldCluster: database.clusterName,
            oldNamespace: database.namespace
          }).catch(() => [])
        : [];
    if (staleDeployments.length > 0) {
      warnings.push({
        code: 'stale_env_references',
        title: 'Apps with hardcoded database URLs',
        detail: `${staleDeployments
          .map((d) => `${d.name} (${d.envKeys.join(', ')})`)
          .join(
            ', '
          )} reference the current host directly and will need their environment variables updated after the move.`
      });
    }

    const sizing = await this.quotas.resolvePodResources(
      destProject.id,
      {
        cpuRequestMilli: database.cpuRequestMilli,
        memoryRequestBytes:
          database.memoryRequestBytes != null ? Number(database.memoryRequestBytes) : null
      },
      'postgres'
    );
    const replicas = Math.max(1, database.replicas ?? 1);
    const quota = await this.checkDestinationQuota(
      database.project,
      destProject,
      sizing.cpuMilli * replicas,
      sizing.memoryBytes * replicas,
      replicas
    );
    if (quota?.willExceed) {
      warnings.push({
        code: 'quota_exceeded',
        title: `Over ${destProject.name}'s quota`,
        detail: 'Moving this database will exceed the destination project cap or owner allowance.'
      });
    }

    const items: MovePreviewItem[] = [
      {
        kind: 'database',
        label: `Postgres ${database.pgMajor} (${database.mode})`,
        detail: database.storageSize
          ? `${database.storageSize} storage, ${replicas} ${replicas === 1 ? 'instance' : 'instances'}`
          : `${replicas} ${replicas === 1 ? 'instance' : 'instances'}`
      }
    ];
    const extensions = Array.isArray(database.installedExtensions)
      ? (database.installedExtensions as unknown[]).filter(
          (e): e is string => typeof e === 'string' && e.length > 0
        )
      : [];
    if (extensions.length > 0) {
      items.push({
        kind: 'extensions',
        label: `${extensions.length} ${extensions.length === 1 ? 'extension' : 'extensions'}`,
        detail: extensions.join(', ')
      });
    }
    if (database.poolerEnabled) {
      items.push({ kind: 'pooler', label: 'Connection pooler' });
    }
    if (database.publicEnabled) {
      items.push({
        kind: 'public_access',
        label: 'Public exposure',
        detail: database.publicPort ? `port ${database.publicPort}` : undefined
      });
    }
    if (database.backupScheduleCron && !database.backupScheduleDisabled) {
      items.push({
        kind: 'backup_schedule',
        label: 'Backup schedule',
        detail: database.backupScheduleCron
      });
    }
    if (boundRows.length > 0) {
      items.push({
        kind: 'bound_apps',
        label: `Update DATABASE_URL on ${boundRows.length} bound ${boundRows.length === 1 ? 'app' : 'apps'}`,
        detail: boundRows.map((r) => r.deployment.displayName ?? r.deployment.name).join(', ')
      });
    }

    return {
      resource: {
        id: database.id,
        name: database.name,
        type: 'database'
      },
      sourceProject: {
        id: database.project.id,
        name: database.project.name,
        slug: database.project.slug
      },
      sourceEnvironment: database.environment
        ? {
            id: database.environment.id,
            name: database.environment.name,
            slug: database.environment.slug,
            namespace: database.environment.namespace
          }
        : null,
      destinationProject: {
        id: destProject.id,
        name: destProject.name,
        slug: destProject.slug
      },
      destinationEnvironment: {
        id: destEnv.id,
        name: destEnv.name,
        slug: destEnv.slug,
        namespace: destEnv.namespace
      },
      proposedName,
      nameCollision,
      blockers,
      warnings,
      items,
      staleDeployments,
      affectedBindings: { outbound: [], inbound: inboundBindings },
      quota
    };
  }

  async previewDatabaseMove(
    databaseId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
    const { access } = await this.projectAccess.assertDatabaseView(databaseId, clerkId, userData);
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this database");
    }
    const database = await this.loadDatabaseForMove(databaseId);
    const { destProject, destEnv } = await this.resolveDestination(
      database.project,
      input,
      clerkId,
      userData
    );
    return this.planDatabaseMove(database, destProject, destEnv, input.name);
  }

  async moveDatabase(databaseId: string, input: MoveInput, clerkId: string, userData?: UserData) {
    const { user, access } = await this.projectAccess.assertDatabaseView(
      databaseId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this database");
    }
    const database = await this.loadDatabaseForMove(databaseId);
    const { destProject, destEnv } = await this.resolveDestination(
      database.project,
      input,
      clerkId,
      userData
    );
    const plan = await this.planDatabaseMove(database, destProject, destEnv, input.name);
    if (plan.blockers.length > 0) {
      throw new BadRequestException(plan.blockers[0]);
    }

    if (database.mode !== 'cnpg') {
      const oldProjectId = database.projectId;
      await this.prisma.database.update({
        where: { id: database.id },
        data: {
          projectId: destProject.id,
          environmentId: destEnv.id,
          name: plan.proposedName,
          templateInstanceId: null
        }
      });
      const now = new Date();
      const op = await this.prisma.databaseOperation.create({
        data: {
          kind: 'move',
          mode: 'in_place',
          status: 'succeeded',
          phase: 'done',
          databaseId: database.id,
          targetDatabaseId: database.id,
          targetNamespace: destEnv.namespace,
          source: {
            databaseId: database.id,
            organizationId: database.project.organizationId,
            projectId: oldProjectId,
            environmentId: database.environmentId,
            name: database.name
          } as Prisma.InputJsonValue,
          target: { type: 'now' } as Prisma.InputJsonValue,
          request: {
            projectId: destProject.id,
            environmentId: destEnv.id,
            name: plan.proposedName
          } as Prisma.InputJsonValue,
          result: {
            fromProjectId: oldProjectId,
            toProjectId: destProject.id,
            databaseId: database.id,
            name: plan.proposedName,
            host: database.host,
            updatedDeployments: [],
            staleDeployments: []
          } as Prisma.InputJsonValue,
          requestedBy: user.id,
          startedAt: now,
          finishedAt: now
        }
      });

      this.orgEvents.emit({
        organizationId: destProject.organizationId,
        type: 'database.changed',
        id: database.id,
        projectId: destProject.id
      });
      this.orgEvents.emit({
        organizationId: destProject.organizationId,
        type: 'project.changed',
        id: destProject.id,
        projectId: destProject.id
      });
      if (oldProjectId !== destProject.id) {
        this.orgEvents.emit({
          organizationId: destProject.organizationId,
          type: 'project.changed',
          id: oldProjectId,
          projectId: oldProjectId
        });
      }
      void this.audit.log({
        action: 'database.moved',
        actorUserId: user.id,
        actorEmail: user.email ?? undefined,
        organizationId: destProject.organizationId,
        projectId: destProject.id,
        targetType: 'database',
        targetId: database.id,
        targetLabel: plan.proposedName,
        metadata: {
          fromProjectId: oldProjectId,
          toProjectId: destProject.id,
          mode: database.mode
        }
      });
      return op;
    }

    const source = await this.dbOperations.sourceFromDatabase(database.id);
    const op = await this.dbOperations.enqueue({
      kind: 'move',
      mode: 'in_place',
      databaseId: database.id,
      source,
      target: database.status === 'ready' ? { type: 'now' } : { type: 'latest' },
      request: {
        projectId: destProject.id,
        environmentId: destEnv.id,
        name: plan.proposedName,
        previousStatus: database.status
      },
      requestedBy: user.id
    });

    void this.audit.log({
      action: 'database.move.started',
      actorUserId: user.id,
      actorEmail: user.email ?? undefined,
      organizationId: destProject.organizationId,
      projectId: database.projectId,
      targetType: 'database',
      targetId: database.id,
      targetLabel: database.name,
      metadata: {
        operationId: op.id,
        fromProjectId: database.projectId,
        toProjectId: destProject.id,
        toEnvironmentId: destEnv.id,
        name: plan.proposedName
      }
    });

    return op;
  }

  private async loadJobForMove(jobId: string) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: {
        project: {
          include: {
            organization: { select: { id: true, name: true, slug: true } }
          }
        },
        environment: true,
        steps: {
          orderBy: { stepOrder: 'asc' },
          include: {
            deployment: {
              select: { id: true, name: true, displayName: true, projectId: true }
            }
          }
        }
      }
    });
    if (!job) throw new NotFoundException(`Job ${jobId} not found`);
    return job;
  }

  private async planJobMove(
    job: Awaited<ReturnType<ResourceMoveService['loadJobForMove']>>,
    destProject: {
      id: string;
      name: string;
      slug: string;
      namespace: string;
      organizationId: string;
      organization: { id: string; name: string; slug: string };
    },
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    requestedName?: string
  ): Promise<MovePreview> {
    if (job.projectId === destProject.id) {
      throw new BadRequestException('This job is already in that project');
    }

    const blockers: string[] = [];
    const warnings: MoveWarning[] = [];

    const clusterBlocker = await this.checkClusterMatch(job.project.namespace, destEnv.clusterId);
    if (clusterBlocker) blockers.push(clusterBlocker);

    const activeRun = await this.prisma.jobRun.findFirst({
      where: { jobId: job.id, status: { in: ACTIVE_JOB_RUN_STATUSES } },
      select: { id: true }
    });
    if (activeRun) {
      blockers.push('A run is currently in progress. Wait for it to finish or cancel it first.');
    }

    const proposedName = (requestedName ?? '').trim() || job.name;
    if (!proposedName) {
      throw new BadRequestException("Job name can't be empty");
    }

    const clash = await this.prisma.job.findFirst({
      where: {
        environmentId: destEnv.id,
        name: proposedName,
        id: { not: job.id }
      },
      select: { id: true }
    });
    const nameCollision = Boolean(clash);
    if (nameCollision) {
      blockers.push(`A job named "${proposedName}" already exists in ${destProject.name}.`);
    }

    const destRegProject = registryProjectOf(this.registry, destEnv.clusterId);
    for (const step of job.steps) {
      if (step.type === 'app' && step.deployment && step.deployment.projectId !== destProject.id) {
        const appName = step.deployment.displayName ?? step.deployment.name;
        blockers.push(
          `Step "${step.name}" uses app "${appName}" in ${job.project.name}. Move that app to ${destProject.name} first, or update the step.`
        );
      }
      if (step.type === 'image' && step.image) {
        try {
          await assertImageOwnedByProject(this.prisma, step.image, destProject, destRegProject);
        } catch {
          blockers.push(
            `Step "${step.name}" uses an image owned by ${job.project.name}, which can't be pulled in ${destProject.name}.`
          );
        }
      }
    }

    const stepVars = job.steps.flatMap((s) =>
      Array.isArray(s.envVars)
        ? (s.envVars as { key: string; value: string; secret?: boolean }[]).map((e) =>
            this.crypto.maybeDecrypt({
              key: e.key,
              value: String(e.value ?? ''),
              secret: Boolean(e.secret)
            })
          )
        : []
    );
    const referencedShared = referencedSharedKeys(stepVars);
    let missingSharedVars: string[] = [];
    if (referencedShared.size > 0) {
      const destShared = await this.prisma.environmentSharedVar.findMany({
        where: { environmentId: destEnv.id },
        select: { key: true }
      });
      const destKeys = new Set(destShared.map((v) => v.key));
      missingSharedVars = [...referencedShared].filter((k) => !destKeys.has(k)).sort();
      if (missingSharedVars.length > 0) {
        warnings.push({
          code: 'missing_shared_vars',
          title: 'Missing shared variables',
          detail: `${destEnv.name} in ${destProject.name} doesn't define ${missingSharedVars.join(', ')}.`
        });
      }
    }

    if (job.scheduleCron) {
      warnings.push({
        code: 'cron_recreated',
        title: 'Schedule moves to the destination namespace',
        detail: `The CronJob will be recreated in ${destProject.name}'s namespace and removed from ${job.project.name}.`
      });
    }

    const items: MovePreviewItem[] = [
      {
        kind: 'steps',
        label: `${job.steps.length} ${job.steps.length === 1 ? 'step' : 'steps'}`,
        detail: job.steps.map((s) => s.name).join(', ') || undefined
      }
    ];
    if (job.scheduleCron) {
      items.push({ kind: 'schedule', label: `Schedule ${job.scheduleCron}` });
    }
    if (stepVars.length > 0) {
      items.push({
        kind: 'env',
        label: `${stepVars.length} step environment ${stepVars.length === 1 ? 'variable' : 'variables'}`
      });
    }

    return {
      resource: {
        id: job.id,
        name: job.name,
        type: 'job'
      },
      sourceProject: {
        id: job.project.id,
        name: job.project.name,
        slug: job.project.slug
      },
      sourceEnvironment: job.environment
        ? {
            id: job.environment.id,
            name: job.environment.name,
            slug: job.environment.slug,
            namespace: job.environment.namespace
          }
        : null,
      destinationProject: {
        id: destProject.id,
        name: destProject.name,
        slug: destProject.slug
      },
      destinationEnvironment: {
        id: destEnv.id,
        name: destEnv.name,
        slug: destEnv.slug,
        namespace: destEnv.namespace
      },
      proposedName,
      nameCollision,
      blockers,
      warnings,
      items,
      missingSharedVars
    };
  }

  async previewJobMove(
    jobId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
    const job = await this.loadJobForMove(jobId);
    const { access } = await this.projectAccess.assertProjectView(job.projectId, clerkId, userData);
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this job");
    }
    const { destProject, destEnv } = await this.resolveDestination(
      job.project,
      { destinationProjectId: input.destinationProjectId, name: input.name },
      clerkId,
      userData
    );
    return this.planJobMove(job, destProject, destEnv, input.name);
  }

  async moveJob(jobId: string, input: MoveInput, clerkId: string, userData?: UserData) {
    const job = await this.loadJobForMove(jobId);
    const { user, access } = await this.projectAccess.assertProjectView(
      job.projectId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this job");
    }
    const { destProject, destEnv } = await this.resolveDestination(
      job.project,
      { destinationProjectId: input.destinationProjectId, name: input.name },
      clerkId,
      userData
    );
    const plan = await this.planJobMove(job, destProject, destEnv, input.name);
    if (plan.blockers.length > 0) {
      throw new BadRequestException(plan.blockers[0]);
    }

    const oldProject = job.project;
    await this.prisma.$transaction(async (tx) => {
      await tx.job.update({
        where: { id: job.id },
        data: {
          projectId: destProject.id,
          environmentId: destEnv.id,
          name: plan.proposedName,
          cronJobName: null,
          removedInClusterAt: null
        }
      });
      await tx.k8sObject.deleteMany({
        where: { jobId: job.id, namespace: oldProject.namespace }
      });
    });

    if (this.moduleRef) {
      const { JobsOrchestratorService } = await import('../jobs/jobs-orchestrator.service.js');
      const orchestrator = this.moduleRef.get(JobsOrchestratorService, { strict: false });
      if (orchestrator) {
        await orchestrator
          .teardownJob({
            id: job.id,
            project: {
              id: oldProject.id,
              namespace: oldProject.namespace,
              organizationId: oldProject.organizationId
            }
          })
          .catch((e: any) =>
            this.logger.warn(`teardown old job ${job.id} failed: ${e?.message ?? e}`)
          );
        await orchestrator
          .syncCronJob(job.id, { recreate: true })
          .catch((e: any) =>
            this.logger.warn(`sync moved job ${job.id} failed: ${e?.message ?? e}`)
          );
      }
    }

    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'job.changed',
      id: job.id,
      projectId: destProject.id
    });
    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'project.changed',
      id: destProject.id,
      projectId: destProject.id
    });
    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'job.changed',
      id: job.id,
      projectId: oldProject.id,
      payload: { movedToProjectId: destProject.id }
    });
    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'project.changed',
      id: oldProject.id,
      projectId: oldProject.id
    });

    void this.audit.log({
      action: 'job.moved',
      actorUserId: user.id,
      actorEmail: user.email ?? undefined,
      organizationId: destProject.organizationId,
      projectId: destProject.id,
      targetType: 'job',
      targetId: job.id,
      targetLabel: plan.proposedName,
      metadata: {
        fromProjectId: oldProject.id,
        toProjectId: destProject.id,
        fromNamespace: oldProject.namespace,
        toNamespace: destProject.namespace
      }
    });

    return {
      id: job.id,
      name: plan.proposedName,
      projectId: destProject.id,
      projectSlug: destProject.slug,
      environmentId: destEnv.id,
      organizationSlug: destProject.organization.slug
    };
  }

  private async loadComposeStackForMove(stackId: string) {
    const stack = await this.prisma.composeStack.findUnique({
      where: { id: stackId },
      include: {
        project: {
          include: {
            organization: { select: { id: true, name: true, slug: true } }
          }
        },
        environment: true,
        deployments: {
          select: { id: true, name: true }
        }
      }
    });
    if (!stack) throw new NotFoundException(`Compose stack ${stackId} not found`);
    return stack;
  }

  private async planComposeStackMove(
    stack: Awaited<ReturnType<ResourceMoveService['loadComposeStackForMove']>>,
    destProject: {
      id: string;
      name: string;
      slug: string;
      namespace: string;
      organizationId: string;
      ownerId: string | null;
      organization: { id: string; name: string; slug: string };
    },
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    requestedName?: string
  ): Promise<{ preview: MovePreview; childPlans: { id: string; proposedName: string }[] }> {
    const sourceEnvId = stack.environmentId;
    if (stack.projectId === destProject.id && sourceEnvId === destEnv.id) {
      throw new BadRequestException(
        'This compose stack is already in that project and environment'
      );
    }

    const blockers: string[] = [];
    const warnings: MoveWarning[] = [];

    const sourceNs = stack.environment?.namespace ?? stack.project.namespace;
    const clusterBlocker = await this.checkClusterMatch(sourceNs, destEnv.clusterId);
    if (clusterBlocker) blockers.push(clusterBlocker);

    const proposedName = (requestedName ?? '').trim() || stack.name;
    if (!proposedName) {
      throw new BadRequestException("Compose stack name can't be empty");
    }

    const stackClash = await this.prisma.composeStack.findFirst({
      where: {
        projectId: destProject.id,
        name: proposedName,
        id: { not: stack.id }
      },
      select: { id: true }
    });
    const nameCollision = Boolean(stackClash);
    if (nameCollision) {
      blockers.push(
        `A compose stack named "${proposedName}" already exists in ${destProject.name}.`
      );
    }

    const siblingIds = new Set(stack.deployments.map((d) => d.id));
    const childPlans: { id: string; proposedName: string }[] = [];
    const seenWarningCodes = new Set<string>();
    const missingSharedSet = new Set<string>();
    const items: MovePreviewItem[] = [];

    for (const childRef of stack.deployments) {
      const child = await this.loadDeploymentForMove(childRef.id);
      const childPreview = await this.planDeploymentMove(child, destProject, destEnv, undefined, {
        fromComposeStack: true,
        movingDeploymentIds: siblingIds
      });
      childPlans.push({ id: child.id, proposedName: childPreview.proposedName });
      items.push({
        kind: 'deployment',
        label: child.displayName ?? child.name,
        detail:
          child.ingresses.length > 0
            ? `${child.ingresses.length} ${child.ingresses.length === 1 ? 'domain' : 'domains'}`
            : undefined
      });
      for (const b of childPreview.blockers) {
        blockers.push(`${child.name}: ${b}`);
      }
      for (const w of childPreview.warnings) {
        if (!seenWarningCodes.has(w.code)) {
          seenWarningCodes.add(w.code);
          warnings.push(w);
        }
      }
      for (const k of childPreview.missingSharedVars ?? []) {
        missingSharedSet.add(k);
      }
    }

    return {
      preview: {
        resource: {
          id: stack.id,
          name: stack.name,
          type: 'compose_stack'
        },
        sourceProject: {
          id: stack.project.id,
          name: stack.project.name,
          slug: stack.project.slug
        },
        sourceEnvironment: stack.environment
          ? {
              id: stack.environment.id,
              name: stack.environment.name,
              slug: stack.environment.slug,
              namespace: stack.environment.namespace
            }
          : null,
        destinationProject: {
          id: destProject.id,
          name: destProject.name,
          slug: destProject.slug
        },
        destinationEnvironment: {
          id: destEnv.id,
          name: destEnv.name,
          slug: destEnv.slug,
          namespace: destEnv.namespace
        },
        proposedName,
        nameCollision,
        blockers,
        warnings,
        items,
        missingSharedVars: [...missingSharedSet].sort()
      },
      childPlans
    };
  }

  async previewComposeStackMove(
    stackId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
    const stack = await this.loadComposeStackForMove(stackId);
    const { access } = await this.projectAccess.assertProjectView(
      stack.projectId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this compose stack");
    }
    const { destProject, destEnv } = await this.resolveDestination(
      stack.project,
      input,
      clerkId,
      userData
    );
    const { preview } = await this.planComposeStackMove(stack, destProject, destEnv, input.name);
    return preview;
  }

  async moveComposeStack(stackId: string, input: MoveInput, clerkId: string, userData?: UserData) {
    const stack = await this.loadComposeStackForMove(stackId);
    const { user, access } = await this.projectAccess.assertProjectView(
      stack.projectId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this compose stack");
    }
    const { destProject, destEnv } = await this.resolveDestination(
      stack.project,
      input,
      clerkId,
      userData
    );
    const { preview, childPlans } = await this.planComposeStackMove(
      stack,
      destProject,
      destEnv,
      input.name
    );
    if (preview.blockers.length > 0) {
      throw new BadRequestException(preview.blockers[0]);
    }

    const oldProjectId = stack.projectId;
    await this.prisma.composeStack.update({
      where: { id: stack.id },
      data: {
        projectId: destProject.id,
        environmentId: destEnv.id,
        name: preview.proposedName
      }
    });

    for (const childPlan of childPlans) {
      const child = await this.loadDeploymentForMove(childPlan.id);
      await this.executeDeploymentMove(child, destProject, destEnv, childPlan.proposedName, user);
    }

    this.orgEvents.emit({
      organizationId: destProject.organizationId,
      type: 'project.changed',
      id: destProject.id,
      projectId: destProject.id
    });
    if (oldProjectId !== destProject.id) {
      this.orgEvents.emit({
        organizationId: destProject.organizationId,
        type: 'project.changed',
        id: oldProjectId,
        projectId: oldProjectId
      });
    }

    void this.audit.log({
      action: 'compose_stack.moved',
      actorUserId: user.id,
      actorEmail: user.email ?? undefined,
      organizationId: destProject.organizationId,
      projectId: destProject.id,
      targetType: 'compose_stack',
      targetId: stack.id,
      targetLabel: preview.proposedName,
      metadata: {
        fromProjectId: oldProjectId,
        toProjectId: destProject.id,
        toEnvironmentId: destEnv.id,
        movedDeployments: childPlans.length
      }
    });

    return {
      id: stack.id,
      name: preview.proposedName,
      projectId: destProject.id,
      projectSlug: destProject.slug,
      environmentId: destEnv.id,
      movedDeployments: childPlans.length,
      organizationSlug: destProject.organization.slug
    };
  }

  private async loadIngressForMove(ingressId: string) {
    const ing = await this.prisma.ingress.findUnique({
      where: { id: ingressId },
      include: {
        project: {
          include: {
            organization: { select: { id: true, name: true, slug: true } }
          }
        },
        environment: true,
        deployment: { select: { id: true, name: true, displayName: true } },
        service: true
      }
    });
    if (!ing) throw new NotFoundException(`Domain ${ingressId} not found`);
    return ing;
  }

  private async resolveDestinationDeployment(
    sourceProject: { id: string; organizationId: string },
    input: IngressMoveInput,
    clerkId: string,
    userData?: UserData
  ) {
    const destDeploymentId = String(input.destinationDeploymentId ?? '').trim();
    if (!destDeploymentId) {
      throw new BadRequestException('destinationDeploymentId is required');
    }

    const destDeployment = await this.prisma.deployment.findUnique({
      where: { id: destDeploymentId },
      include: {
        project: {
          include: {
            organization: { select: { id: true, name: true, slug: true } }
          }
        },
        environment: true,
        services: {
          include: { ports: true },
          orderBy: { createdAt: 'asc' }
        },
        ingresses: {
          select: { id: true, host: true, path: true }
        }
      }
    });
    if (!destDeployment || destDeployment.project.organizationId !== sourceProject.organizationId) {
      throw new NotFoundException('Destination deployment not found');
    }

    const { access: destAccess } = await this.projectAccess.assertProjectView(
      destDeployment.projectId,
      clerkId,
      userData
    );
    if (!destAccess.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move domains onto that app");
    }

    const destEnv =
      destDeployment.environment ??
      (await this.environments.resolveEnvironment(destDeployment.projectId));

    return { destDeployment, destEnv };
  }

  private async planIngressMove(
    ing: Awaited<ReturnType<ResourceMoveService['loadIngressForMove']>>,
    destDeployment: Awaited<
      ReturnType<ResourceMoveService['resolveDestinationDeployment']>
    >['destDeployment'],
    destEnv: { id: string; name: string; slug: string; namespace: string; clusterId: string },
    input: IngressMoveInput
  ): Promise<{
    preview: MovePreview;
    targetService: (typeof destDeployment.services)[number] | null;
    targetPort: number | null;
  }> {
    const targetService = input.serviceId
      ? (destDeployment.services.find((s) => s.id === input.serviceId) ?? null)
      : (destDeployment.services[0] ?? null);
    const targetPort =
      input.servicePort ?? targetService?.ports[0]?.port ?? targetService?.port ?? null;

    if (
      ing.deploymentId === destDeployment.id &&
      (!input.serviceId || input.serviceId === ing.serviceId) &&
      (!input.servicePort || input.servicePort === ing.servicePort)
    ) {
      throw new BadRequestException('This domain already points at that app');
    }

    const blockers: string[] = [];
    const warnings: MoveWarning[] = [];

    if (ing.redirectTarget) {
      blockers.push("Redirect domains aren't attached to an app and can't be moved to one.");
    }

    const clusterBlocker = await this.checkClusterMatch(ing.namespace, destEnv.clusterId);
    if (clusterBlocker) blockers.push(clusterBlocker);

    if (!targetService) {
      blockers.push(
        input.serviceId
          ? `Service ${input.serviceId} doesn't belong to ${destDeployment.displayName ?? destDeployment.name}.`
          : `${destDeployment.displayName ?? destDeployment.name} has no service port configured to route traffic to.`
      );
    }

    const duplicate = destDeployment.ingresses.find(
      (existing) =>
        existing.id !== ing.id && existing.host === ing.host && existing.path === ing.path
    );
    if (duplicate) {
      blockers.push(
        `${destDeployment.displayName ?? destDeployment.name} already routes ${ing.host}${ing.path && ing.path !== '/' ? ing.path : ''}.`
      );
    }

    const destLabel = destDeployment.displayName ?? destDeployment.name;
    const items: MovePreviewItem[] = [
      {
        kind: 'domain',
        label: `${ing.host}${ing.path && ing.path !== '/' ? ing.path : ''}`,
        detail: `routes to ${destLabel}${targetService && targetPort ? ` (${targetService.name}:${targetPort})` : ''}`
      }
    ];
    if (ing.tlsSecretName) {
      items.push({
        kind: 'tls',
        label: 'TLS certificate',
        detail:
          ing.namespace === destEnv.namespace
            ? 'reused in place'
            : 'copied to destination namespace'
      });
    }
    if (ing.protectionMode !== 'none') {
      items.push({
        kind: 'protection',
        label: `Access protection (${ing.protectionMode})`
      });
    }

    return {
      preview: {
        resource: {
          id: ing.id,
          name: `${ing.host}${ing.path && ing.path !== '/' ? ing.path : ''}`,
          type: 'ingress'
        },
        sourceProject: {
          id: ing.project.id,
          name: ing.project.name,
          slug: ing.project.slug
        },
        sourceEnvironment: ing.environment
          ? {
              id: ing.environment.id,
              name: ing.environment.name,
              slug: ing.environment.slug,
              namespace: ing.environment.namespace
            }
          : null,
        destinationProject: {
          id: destDeployment.project.id,
          name: destDeployment.project.name,
          slug: destDeployment.project.slug
        },
        destinationEnvironment: {
          id: destEnv.id,
          name: destEnv.name,
          slug: destEnv.slug,
          namespace: destEnv.namespace
        },
        destinationDeployment: {
          id: destDeployment.id,
          name: destLabel,
          serviceId: targetService?.id ?? null,
          serviceName: targetService?.name ?? null,
          servicePort: targetPort
        },
        proposedName: ing.host,
        nameCollision: Boolean(duplicate),
        blockers,
        warnings,
        items
      },
      targetService,
      targetPort
    };
  }

  async previewIngressMove(
    ingressId: string,
    input: IngressMoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
    const ing = await this.loadIngressForMove(ingressId);
    const { access } = await this.projectAccess.assertProjectView(ing.projectId, clerkId, userData);
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this domain");
    }
    const { destDeployment, destEnv } = await this.resolveDestinationDeployment(
      ing.project,
      input,
      clerkId,
      userData
    );
    const { preview } = await this.planIngressMove(ing, destDeployment, destEnv, input);
    return preview;
  }

  async moveIngress(
    ingressId: string,
    input: IngressMoveInput,
    clerkId: string,
    userData?: UserData
  ) {
    const ing = await this.loadIngressForMove(ingressId);
    const { user, access } = await this.projectAccess.assertProjectView(
      ing.projectId,
      clerkId,
      userData
    );
    if (!access.canEdit) {
      throw new ForbiddenException("Your role doesn't allow you to move this domain");
    }
    const { destDeployment, destEnv } = await this.resolveDestinationDeployment(
      ing.project,
      input,
      clerkId,
      userData
    );
    const { preview, targetService, targetPort } = await this.planIngressMove(
      ing,
      destDeployment,
      destEnv,
      input
    );
    if (preview.blockers.length > 0 || !targetService || !targetPort) {
      throw new BadRequestException(preview.blockers[0] || "Can't move this domain");
    }

    const srcNs = ing.namespace;
    const destNs = destEnv.namespace;
    const oldProjectId = ing.projectId;
    const oldDeploymentId = ing.deploymentId;

    const siblingRows = await this.prisma.ingress.findMany({
      where: {
        namespace: srcNs,
        name: ing.name,
        id: { not: ing.id }
      },
      include: { service: true }
    });

    let newIngName = ing.name;
    if (srcNs !== destNs || siblingRows.length > 0) {
      let counter = 1;
      while (true) {
        const clash = await this.prisma.ingress.findFirst({
          where: {
            namespace: destNs,
            name: newIngName,
            id: { not: ing.id }
          },
          select: { id: true }
        });
        if (!clash) break;
        newIngName = truncateK8sName(`${ing.name}-${counter++}`);
      }
    }

    const planRow = {
      id: ing.id,
      name: ing.name,
      newName: newIngName,
      host: ing.host,
      path: ing.path,
      pathType: ing.pathType,
      tlsSecretName: ing.tlsSecretName,
      tlsHosts: ing.tlsHosts,
      ingressClass: ing.ingressClass,
      entrypoints: ing.entrypoints,
      annotations: ing.annotations,
      protectionMode: ing.protectionMode,
      redirectTarget: ing.redirectTarget,
      servicePort: targetPort,
      serviceName: targetService.name
    };

    try {
      await this.ingress.recreateIngressesInNamespace(srcNs, destNs, [planRow]);
    } catch (err) {
      if (srcNs !== destNs || newIngName !== ing.name) {
        await this.k8sNetwork.deleteIngress(destNs, newIngName).catch(() => {});
      }
      throw err;
    }

    const updated = await this.prisma.ingress.update({
      where: { id: ing.id },
      data: {
        projectId: destDeployment.projectId,
        environmentId: destEnv.id,
        deploymentId: destDeployment.id,
        serviceId: targetService.id,
        servicePort: targetPort,
        namespace: destNs,
        name: newIngName,
        templateInstanceId: null
      }
    });

    if (srcNs !== destNs || newIngName !== ing.name) {
      if (siblingRows.length === 0) {
        await this.k8sNetwork.deleteIngress(srcNs, ing.name).catch((e) => {
          this.logger.warn(`delete old ingress ${srcNs}/${ing.name} failed: ${e?.message ?? e}`);
        });
      } else {
        const remainingPlan = siblingRows.map((row) => ({
          id: row.id,
          name: row.name,
          newName: row.name,
          host: row.host,
          path: row.path,
          pathType: row.pathType,
          tlsSecretName: row.tlsSecretName,
          tlsHosts: row.tlsHosts,
          ingressClass: row.ingressClass,
          entrypoints: row.entrypoints,
          annotations: row.annotations,
          protectionMode: row.protectionMode,
          redirectTarget: row.redirectTarget,
          servicePort: row.servicePort ?? row.service?.port ?? null,
          serviceName: row.service?.name ?? null
        }));
        await this.ingress
          .recreateIngressesInNamespace(srcNs, srcNs, remainingPlan)
          .catch((e) =>
            this.logger.warn(
              `re-apply remaining paths on ${srcNs}/${ing.name} failed: ${e?.message ?? e}`
            )
          );
      }
    }

    this.orgEvents.emit({
      organizationId: destDeployment.project.organizationId,
      type: 'deployment.changed',
      id: destDeployment.id,
      projectId: destDeployment.projectId
    });
    this.orgEvents.emit({
      organizationId: destDeployment.project.organizationId,
      type: 'project.changed',
      id: destDeployment.projectId,
      projectId: destDeployment.projectId
    });
    if (oldDeploymentId && oldDeploymentId !== destDeployment.id) {
      this.orgEvents.emit({
        organizationId: destDeployment.project.organizationId,
        type: 'deployment.changed',
        id: oldDeploymentId,
        projectId: oldProjectId
      });
    }
    if (oldProjectId !== destDeployment.projectId) {
      this.orgEvents.emit({
        organizationId: destDeployment.project.organizationId,
        type: 'project.changed',
        id: oldProjectId,
        projectId: oldProjectId
      });
    }

    void this.audit.log({
      action: 'ingress.moved',
      actorUserId: user.id,
      actorEmail: user.email ?? undefined,
      organizationId: destDeployment.project.organizationId,
      projectId: destDeployment.projectId,
      deploymentId: destDeployment.id,
      targetType: 'ingress',
      targetId: ing.id,
      targetLabel: ing.host,
      metadata: {
        fromProjectId: oldProjectId,
        toProjectId: destDeployment.projectId,
        fromDeploymentId: oldDeploymentId,
        toDeploymentId: destDeployment.id,
        fromNamespace: srcNs,
        toNamespace: destNs,
        servicePort: targetPort
      }
    });

    return {
      ...scrubIngress(updated),
      projectSlug: destDeployment.project.slug,
      organizationSlug: destDeployment.project.organization.slug
    };
  }
}
