import {
  BadRequestException,
  ConflictException,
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
import { aliasConflictMessage, planComposeAliases } from '../compose-stacks/compose-network';
import { imageRegistryHost } from './registry-credentials';
import { reposWithinOrg } from './repo-owner';
import { assertProjectsInOrg } from './org-boundary';
import { moveCopyAnnotations, moveCopyInProgress } from '../kubernetes/move-copy';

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
const ANSWER_AFTER_MS = 20_000;

type LoadedDeployment = Awaited<ReturnType<ResourceMoveService['loadDeploymentForMove']>>;

type MoveUser = { id: string; email?: string | null };

interface DestinationProject {
  id: string;
  name: string;
  slug: string;
  namespace: string;
  organizationId: string;
  ownerId: string | null;
  organization: { id: string; name: string; slug: string; databasePublicIp?: string | null };
}

interface DestinationEnvironment {
  id: string;
  name: string;
  slug: string;
  namespace: string;
  clusterId: string;
}

type IngressPlanRow = Parameters<IngressService['recreateIngressesInNamespace']>[2][number];

interface StagedMove {
  start: () => Promise<void>;
  waitReady: () => Promise<void>;
  route: () => Promise<void>;
  commit: (tx: Prisma.TransactionClient) => Promise<void>;
  finish: () => Promise<void>;
  rollback: () => Promise<void>;
  copiedRegistryCredentials: string[];
}

function servicePorts(service: LoadedDeployment['services'][number]) {
  if (service.ports.length === 0) {
    return [
      {
        name: 'http',
        containerPort: service.targetPort,
        servicePort: service.port,
        protocol: service.protocol
      }
    ];
  }
  return service.ports.map((p) => ({
    name: p.name ?? undefined,
    containerPort: p.targetPort,
    servicePort: p.port,
    protocol: p.protocol
  }));
}

function ingressPlanRow(
  row: Omit<IngressPlanRow, 'newName' | 'servicePort' | 'serviceName'>,
  newName: string,
  backend: { name: string | null; port: number | null }
): IngressPlanRow {
  return {
    id: row.id,
    name: row.name,
    newName,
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
    servicePort: backend.port,
    serviceName: backend.name
  };
}

function errorText(e: unknown): string {
  const response = (e as { response?: { message?: unknown } })?.response;
  if (typeof response?.message === 'string') return response.message;
  return e instanceof Error ? e.message : String(e);
}

function envFingerprint(vars: { key: string; value: string }[]): string {
  return JSON.stringify(vars.map((v) => [v.key, v.value]).sort());
}

function sameIds(a: { id: string }[], b: { id: string }[]): boolean {
  const ids = new Set(b.map((row) => row.id));
  return a.length === b.length && a.every((row) => ids.has(row.id));
}

function nameList(
  rows: { name: string; projectId: string }[],
  visible: (projectId: string) => boolean
): string {
  const shown = [...new Set(rows.filter((r) => visible(r.projectId)).map((r) => r.name))];
  const hidden = rows.filter((r) => !visible(r.projectId)).length;
  if (hidden > 0) shown.push(`${hidden} in projects you can't see`);
  return shown.join(', ');
}

@Injectable()
export class ResourceMoveService {
  private readonly logger = new Logger(ResourceMoveService.name);

  private readonly moving = new Set<string>();

  protected answerAfterMs = ANSWER_AFTER_MS;

  protected retryDelayMs = 2_000;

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

    const { access: destAccess } = await this.projectAccess
      .assertProjectView(destProject.id, clerkId, userData)
      .catch((e) => {
        throw e instanceof NotFoundException
          ? new NotFoundException('Destination project not found')
          : e;
      });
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

  private async requireEditOn(
    projectId: string,
    label: string,
    action: string,
    clerkId: string,
    userData?: UserData
  ) {
    const { user, access } = await this.projectAccess
      .assertProjectView(projectId, clerkId, userData)
      .catch((e) => {
        throw e instanceof NotFoundException ? new NotFoundException(`${label} not found`) : e;
      });
    if (!access.canEdit) {
      throw new ForbiddenException(`Your role doesn't allow you to move this ${action}`);
    }
    return user;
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
    visible: (projectId: string) => boolean,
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
        title: 'Runs in both projects for a moment',
        detail: `The app starts in ${destProject.name} first. Traffic switches once it's ready, then the old pods stop.`
      });
    }

    if (deployment.services.length > 0) {
      warnings.push({
        code: 'internal_hostname',
        title: 'Internal address changes',
        detail: `In-cluster traffic shifts from ${deployment.namespace}.svc.cluster.local to ${destEnv.namespace}.svc.cluster.local.`
      });
    }

    if (deployment.tailscaleExposed) {
      warnings.push({
        code: 'tailnet_address',
        title: 'Tailnet address changes',
        detail: `The app's name on your tailnet becomes ${proposedName}-${destEnv.namespace}.`
      });
    }

    const siblingIds = opts?.movingDeploymentIds ?? new Set([deployment.id]);
    const outboundRows: {
      bindingName: string;
      resourceType: string;
      resourceId: string;
      name: string;
      projectId: string;
    }[] = [];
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
              where: {
                id: { in: dbIds },
                project: { organizationId: destProject.organizationId }
              },
              select: { id: true, name: true, projectId: true }
            })
          : ([] as { id: string; name: string; projectId: string }[]),
        depIds.length
          ? this.prisma.deployment.findMany({
              where: {
                id: { in: depIds },
                project: { organizationId: destProject.organizationId }
              },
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
            outboundRows.push({
              bindingName: b.name,
              resourceType: 'database',
              resourceId: db.id,
              name: db.name,
              projectId: db.projectId
            });
          }
        } else {
          const dep = depMap.get(b.resourceId);
          if (dep && dep.projectId !== destProject.id && !siblingIds.has(dep.id)) {
            outboundRows.push({
              bindingName: b.name,
              resourceType: 'deployment',
              resourceId: dep.id,
              name: dep.displayName ?? dep.name,
              projectId: dep.projectId
            });
          }
        }
      }
    }

    const inboundRows = await this.prisma.resourceBinding.findMany({
      where: {
        resourceType: 'deployment',
        resourceId: deployment.id,
        deployment: { project: { organizationId: destProject.organizationId } }
      },
      select: {
        deployment: { select: { id: true, name: true, displayName: true, projectId: true } }
      }
    });
    const inbound = inboundRows
      .map((r) => r.deployment)
      .filter((d) => d.projectId !== destProject.id && !siblingIds.has(d.id));

    if (outboundRows.length > 0) {
      warnings.push({
        code: 'outbound_bindings',
        title: 'Connected resources stay behind',
        detail: `${nameList(outboundRows, visible)} won't be reachable privately until moved to ${destProject.name} too.`
      });
    }

    if (inbound.length > 0) {
      warnings.push({
        code: 'inbound_bindings',
        title: 'Other apps connect to this app',
        detail: `These apps will lose private access until they move too: ${nameList(
          inbound.map((d) => ({ name: d.displayName ?? d.name, projectId: d.projectId })),
          visible
        )}.`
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
        job: {
          projectId: { not: destProject.id },
          project: { organizationId: destProject.organizationId }
        }
      },
      select: { job: { select: { id: true, name: true, projectId: true } } }
    });
    if (referencingJobs.length > 0) {
      const jobs = [...new Map(referencingJobs.map((r) => [r.job.id, r.job])).values()];
      warnings.push({
        code: 'referencing_jobs',
        title: 'Jobs reference this app',
        detail: `These jobs run steps using this app: ${nameList(jobs, visible)}. Move them too if they should stay together.`
      });
    }

    const credentials = await this.registryCredentialPlan(deployment, destProject.id);
    const registryCredentialsToCopy = credentials.copy ? [credentials.copy] : [];
    if (credentials.kept) {
      const { registry, username } = credentials.kept;
      warnings.push({
        code: 'registry_credential_exists',
        title: `${registry} credential already exists in ${destProject.name}`,
        detail: `${destProject.name} already configures ${registry} as ${username}; the existing destination credential will be kept.`
      });
    }
    if (credentials.leftBehind.length > 0) {
      warnings.push({
        code: 'registry_credentials_stay',
        title: 'Registry credentials stay behind',
        detail: `If this app builds from a private image on ${credentials.leftBehind.join(', ')}, add that credential to ${destProject.name} first.`
      });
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
      blockers.push(
        `This app doesn't fit in ${destProject.name}'s quota. Raise the project's limits or free up room first.`
      );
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
      affectedBindings: {
        outbound: outboundRows
          .filter((r) => visible(r.projectId))
          .map(({ name, projectId: _projectId, ...row }) => ({ ...row, resourceName: name })),
        inbound: inbound
          .filter((d) => visible(d.projectId))
          .map((d) => ({ deploymentId: d.id, deploymentName: d.displayName ?? d.name }))
      },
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
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    return this.planDeploymentMove(deployment, destProject, destEnv, visible, input.name);
  }

  private async stageDeploymentMove(
    deployment: LoadedDeployment,
    destProject: DestinationProject,
    destEnv: DestinationEnvironment,
    proposedName: string,
    user: MoveUser,
    siblings: ReadonlySet<string> = new Set()
  ): Promise<StagedMove> {
    const srcNs = deployment.namespace;
    const destNs = destEnv.namespace;
    const oldName = deployment.name;
    const oldProjectId = deployment.projectId;
    const undo: (() => Promise<unknown>)[] = [];
    const rollback = async () => {
      for (const step of undo.reverse()) {
        await step().catch((e) =>
          this.logger.error(
            `rolling back the move of ${srcNs}/${oldName} to ${destNs} left something behind: ${e?.message ?? e}`
          )
        );
      }
      undo.length = 0;
    };

    const regProject = registryProjectOf(this.registry, destEnv.clusterId);
    const platformRepos = [
      ...new Set(
        [deployment.image, ...deployment.imageHistory.map((h) => h.image)]
          .filter((img): img is string => Boolean(img))
          .map((img) => platformImageRepo(img, regProject))
          .filter((repo): repo is string => Boolean(repo))
      )
    ];
    const primaryService = deployment.services[0] ?? null;
    const renamePrimaryService = Boolean(
      primaryService && proposedName !== oldName && primaryService.name === oldName
    );
    const serviceNameFor = (svc: { id: string; name: string }) =>
      renamePrimaryService && primaryService && svc.id === primaryService.id
        ? proposedName
        : svc.name;
    const copiedRegistryCredentials: string[] = [];
    let startedAt = Date.now();
    const extraServices = deployment.services.slice(1);

    const clearInterruptedMove = async () => {
      const copy = (await this.k8sWorkload.moveCopiesIn(destNs)).find(
        (c) => c.name === proposedName && c.deploymentId === deployment.id
      );
      if (!copy) return;
      if (moveCopyInProgress(copy)) {
        throw new ConflictException('This is already being moved. Wait for it to finish.');
      }
      for (const name of new Set(deployment.ingresses.map((i) => i.name))) {
        await this.k8sNetwork.deleteIngress(destNs, await this.freeIngressName(destNs, name));
      }
      for (const extra of extraServices) {
        await this.k8sNetwork.deleteService(destNs, serviceNameFor(extra));
      }
      await this.k8sWorkload.deleteDeployment(proposedName, destNs);
    };

    const start = async () => {
      await clearInterruptedMove();
      const { copy } = await this.registryCredentialPlan(deployment, destProject.id);
      if (copy) {
        const source = await this.prisma.registryCredential.findFirst({
          where: { projectId: oldProjectId, registry: copy.registry },
          select: { registry: true, username: true, password: true }
        });
        if (source) {
          const created = await this.prisma.registryCredential.createMany({
            data: [{ ...source, projectId: destProject.id, createdBy: user.id }],
            skipDuplicates: true
          });
          if (created.count > 0) {
            copiedRegistryCredentials.push(source.registry);
            undo.push(async () => {
              await this.prisma.registryCredential.deleteMany({
                where: { projectId: destProject.id, registry: source.registry }
              });
              await this.registryCredentials.syncProject(destProject.id);
            });
            await this.registryCredentials.syncProject(destProject.id);
          }
        }
      }

      await this.registryCredentials.syncNamespace(destProject.id, destNs);
      await this.quotas
        .applyProjectQuota(destProject.id)
        .catch((e) => this.logger.warn(`applyProjectQuota failed: ${e?.message ?? e}`));

      if (platformRepos.length > 0 && this.registryImagePolicy) {
        const allowed = await reposWithinOrg(
          this.prisma,
          destProject.organizationId,
          platformRepos
        );
        await this.registryImagePolicy
          .allowReposInNamespace(destNs, allowed)
          .catch((e) =>
            this.logger.warn(`allowReposInNamespace(${destNs}) failed: ${e?.message ?? e}`)
          );
        undo.push(async () => this.registryImagePolicy?.reconcile());
      }

      if (!deployment.image) return;

      const ownEnv = deployment.envVars.map((v) => this.crypto.maybeDecrypt(v));
      const sharedRows = await this.prisma.environmentSharedVar.findMany({
        where: { environmentId: destEnv.id },
        select: { key: true, value: true, secret: true }
      });
      const sharedVars = sharedRows.map((v) => this.crypto.maybeDecrypt(v));
      const resources = await this.resourceBindings.valuesFor(deployment.id);
      for (const binding of deployment.resourceBindings) {
        const bound = resources[binding.name];
        if (!bound || binding.resourceType !== 'deployment' || !siblings.has(binding.resourceId)) {
          continue;
        }
        resources[binding.name] = {
          ...bound,
          fields: Object.fromEntries(
            Object.entries(bound.fields).map(([key, value]) => [
              key,
              value.replace(`.${srcNs}.svc.cluster.local`, `.${destNs}.svc.cluster.local`)
            ])
          )
        };
      }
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

      const volumes = deployment.volumes
        .filter((v) => v.type !== 'pvc')
        .map((v) => ({
          name: v.name,
          type: v.type as 'emptyDir' | 'hostPath',
          mountPath: v.mountPath,
          hostPath: v.hostPath ?? undefined,
          readOnly: v.readOnly
        }));

      startedAt = Date.now();
      await this.k8sWorkload.createDeployment({
        namespace: destNs,
        name: proposedName,
        image: deployment.image,
        annotations: moveCopyAnnotations(deployment.id, startedAt),
        args: startArgs,
        replicas: deployment.stopped ? 0 : deployment.replicas,
        ports: primaryService ? servicePorts(primaryService) : [],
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
      undo.push(() => this.k8sWorkload.deleteDeployment(proposedName, destNs));

      for (const extra of extraServices) {
        const serviceName = serviceNameFor(extra);
        await this.k8sNetwork.createDeploymentService({
          namespace: destNs,
          deploymentName: proposedName,
          serviceName,
          ports: servicePorts(extra),
          type: extra.type === 'external' ? 'NodePort' : 'ClusterIP'
        });
        undo.push(() => this.k8sNetwork.deleteService(destNs, serviceName));
      }
    };

    const waitReady = async () => {
      if (!deployment.image || deployment.stopped) return;
      const verdict = await this.k8sWorkload.waitForRollout(proposedName, destNs, {
        sinceMs: startedAt
      });
      if (verdict.state === 'failed') {
        throw new BadRequestException(
          `${deployment.displayName ?? oldName} didn't start in ${destProject.name}, so it stayed where it was: ${verdict.reason}`
        );
      }
    };

    const ingressPlan: IngressPlanRow[] = [];

    const route = async () => {
      if (deployment.image) await this.k8sWorkload.markMoving(srcNs, oldName, deployment.id);
      const serviceById = new Map(deployment.services.map((s) => [s.id, s]));
      const renamed = new Map<string, string>();
      for (const ing of deployment.ingresses) {
        let newName = renamed.get(ing.name);
        if (!newName) {
          newName = await this.freeIngressName(destNs, ing.name);
          renamed.set(ing.name, newName);
        }
        const svc = ing.serviceId ? serviceById.get(ing.serviceId) : primaryService;
        ingressPlan.push(
          ingressPlanRow(ing, newName, {
            port: ing.servicePort ?? svc?.port ?? null,
            name: svc ? serviceNameFor(svc) : null
          })
        );
      }
      if (ingressPlan.length === 0) return;
      await this.ingress.recreateIngressesInNamespace(srcNs, destNs, ingressPlan);
      for (const name of new Set(ingressPlan.map((i) => i.newName))) {
        undo.push(() => this.k8sNetwork.deleteIngress(destNs, name));
      }
    };

    const commit = async (tx: Prisma.TransactionClient) => {
      const current = await tx.deployment.findUnique({
        where: { id: deployment.id },
        select: {
          projectId: true,
          environmentId: true,
          namespace: true,
          name: true,
          image: true,
          replicas: true,
          stopped: true,
          buildStatus: true,
          envVars: { select: { key: true, value: true } },
          services: { select: { id: true } },
          ingresses: { select: { id: true } }
        }
      });
      if (
        !current ||
        current.projectId !== oldProjectId ||
        current.environmentId !== deployment.environmentId ||
        current.namespace !== srcNs ||
        current.name !== oldName ||
        current.image !== deployment.image ||
        current.replicas !== deployment.replicas ||
        current.stopped !== deployment.stopped ||
        current.buildStatus === 'building' ||
        envFingerprint(current.envVars) !== envFingerprint(deployment.envVars) ||
        !sameIds(current.services, deployment.services) ||
        !sameIds(current.ingresses, deployment.ingresses)
      ) {
        throw new ConflictException(
          `${deployment.displayName ?? oldName} changed while it was moving, so it stayed where it was. Try again.`
        );
      }

      await tx.deployment.update({
        where: { id: deployment.id },
        data: {
          projectId: destProject.id,
          environmentId: destEnv.id,
          namespace: destNs,
          name: proposedName,
          templateInstanceId: null,
          tailscaleExposed: false,
          tailscaleHostname: null,
          tailscaleExposedBy: null,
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
    };

    const finish = async () => {
      const attempt = (what: string, run: () => Promise<unknown>) =>
        this.withRetries(run).catch((e) =>
          this.logger.error(`after moving ${srcNs}/${oldName}: ${what} failed: ${e?.message ?? e}`)
        );

      await attempt('showing the new pods', () =>
        this.showMovedApp(destNs, proposedName, deployment.id, destProject.id)
      );

      for (const name of new Set(deployment.ingresses.map((i) => i.name))) {
        await attempt(`deleting ingress ${srcNs}/${name}`, async () => {
          await this.k8sNetwork.deleteIngress(srcNs, name);
          await this.ingress.clearFailedSync(srcNs, name);
        });
      }
      if (ingressPlan.some((row) => row.tlsSecretName)) {
        void attempt('copying wildcard certificates', () =>
          this.k8sNetwork.reconcileWildcardSecrets()
        );
      }
      const guarded = ingressPlan.filter((row) => row.protectionMode !== 'none');
      for (const name of new Set(guarded.map((row) => row.newName))) {
        await attempt(`syncing ingress ${destNs}/${name}`, () =>
          this.k8sNetwork.syncIngressBackends(destNs, name)
        );
      }

      const publicPorts = deployment.services.flatMap((s) =>
        s.ports.filter((p) => p.publicEnabled)
      );
      if (publicPorts.length > 0) {
        await attempt('closing the old public ports', () =>
          this.k8sNetwork.unexposeAllDeploymentPortsPublic(srcNs, oldName)
        );
        await attempt('removing the old public port policy', () =>
          this.k8sNetwork.deletePublicDeploymentNetworkPolicy(srcNs, oldName)
        );
        if (deployment.image) {
          for (const port of publicPorts) {
            const { publicPort } = port;
            if (!publicPort) continue;
            await attempt(`opening public port ${publicPort}`, async () => {
              const loadBalancerIp = await this.deployments.publicIpFor(
                destNs,
                destProject.organization?.databasePublicIp
              );
              if (!loadBalancerIp) return;
              await this.k8sNetwork.exposeDeploymentPortPublic({
                namespace: destNs,
                deploymentName: proposedName,
                loadBalancerIp,
                targetPort: port.targetPort,
                protocol: port.protocol,
                publicPort,
                preserveClientIp: port.preserveClientIp
              });
            });
          }
          await attempt('allowing public port traffic', () =>
            this.k8sNetwork.upsertPublicDeploymentNetworkPolicy(
              destNs,
              proposedName,
              publicPorts.map((port) => ({ port: port.targetPort, protocol: port.protocol }))
            )
          );
        }
      }

      if (deployment.tailscaleExposed && deployment.image) {
        await attempt('removing the old tailnet address', () =>
          this.tailscale.cleanupDeployment({
            id: deployment.id,
            name: oldName,
            namespace: srcNs,
            tailscaleExposed: true
          })
        );
        await attempt('adding the new tailnet address', () =>
          this.tailscale.exposeDeployment(deployment.id, deployment.tailscaleExposedBy || user.id)
        );
      }

      for (const svc of deployment.services) {
        await attempt(`deleting service ${srcNs}/${svc.name}`, () =>
          this.k8sNetwork.deleteService(srcNs, svc.name)
        );
      }
      await attempt(`deleting the old app ${srcNs}/${oldName}`, () =>
        this.k8sWorkload.deleteDeployment(oldName, srcNs)
      );
      await attempt('updating connected apps', () =>
        this.deployments.reapplyEnvForResource('deployment', deployment.id)
      );
      if (oldProjectId !== destProject.id) {
        await attempt('updating the old quota', () => this.quotas.applyProjectQuota(oldProjectId));
      }
      if (platformRepos.length > 0 && this.registryImagePolicy) {
        void attempt('updating the image policy', async () =>
          this.registryImagePolicy?.reconcile()
        );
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
          fromEnvironmentId: deployment.environmentId,
          toEnvironmentId: destEnv.id,
          fromNamespace: srcNs,
          toNamespace: destNs,
          oldName,
          newName: proposedName
        }
      });
    };

    return { start, waitReady, route, commit, finish, rollback, copiedRegistryCredentials };
  }

  private async showMovedApp(
    namespace: string,
    name: string,
    deploymentId: string,
    projectId: string
  ): Promise<void> {
    if (!this.moduleRef) return;
    const objects = await this.prisma.k8sObject.findMany({
      where: {
        namespace,
        deploymentId: null,
        OR: [
          { kind: 'Deployment', name },
          {
            kind: { in: ['Pod', 'ReplicaSet'] },
            manifest: {
              path: ['metadata', 'labels', 'app.kubernetes.io/name'],
              equals: name
            }
          }
        ]
      },
      select: { uid: true, kind: true, manifest: true }
    });
    if (objects.length === 0) return;
    const { WorkloadConsumer } = await import('../engine/consumers/workload.consumer.js');
    const { PodConsumer } = await import('../engine/consumers/pod.consumer.js');
    const workloads = this.moduleRef.get(WorkloadConsumer, { strict: false });
    const pods = this.moduleRef.get(PodConsumer, { strict: false });
    workloads.forget(namespace, name);
    pods.forget(namespace, name);
    for (const { kind, manifest } of objects) {
      if (kind === 'Deployment') await workloads.onEvent('update', manifest as any);
      if (kind === 'Pod') await pods.onEvent('update', manifest as any);
    }
    await this.prisma.k8sObject.updateMany({
      where: { uid: { in: objects.map((object) => object.uid) } },
      data: { deploymentId, projectId }
    });
  }

  private async runMoves(
    moves: StagedMove[],
    projects: { from: string; to: string; organizationId: string },
    extra: {
      afterStart?: () => Promise<void>;
      commit?: (tx: Prisma.TransactionClient) => Promise<unknown>;
      rollback?: () => Promise<unknown>;
    } = {}
  ): Promise<void> {
    try {
      for (const move of moves) await move.start();
      await extra.afterStart?.();
      const ready = await Promise.allSettled(moves.map((move) => move.waitReady()));
      const failed = ready.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (failed) throw failed.reason;
      for (const move of moves) await move.route();
      await this.prisma.$transaction(
        async (tx) => {
          await assertProjectsInOrg(tx, [projects.from, projects.to], projects.organizationId);
          await extra.commit?.(tx);
          for (const move of moves) await move.commit(tx);
        },
        { timeout: 30_000 }
      );
    } catch (err) {
      for (const move of [...moves].reverse()) await move.rollback();
      await extra
        .rollback?.()
        .catch((e) => this.logger.error(`move rollback failed: ${e?.message ?? e}`));
      throw err;
    }
    for (const move of moves) await move.finish();
  }

  private async settleOrDefer<T extends object>(
    id: string,
    run: () => Promise<T>,
    pending: T & { pending: true },
    onLateFailure: (reason: string) => void
  ): Promise<T | (T & { pending: true })> {
    if (this.moving.has(id)) {
      throw new ConflictException('This is already being moved. Wait for it to finish.');
    }
    this.moving.add(id);
    const work = run().finally(() => this.moving.delete(id));
    let timer: NodeJS.Timeout | undefined;
    const waited = new Promise<'later'>((resolve) => {
      timer = setTimeout(() => resolve('later'), this.answerAfterMs);
    });
    const first = await Promise.race([work, waited]).finally(() => clearTimeout(timer));
    if (first !== 'later') return first as T;
    work.catch((e) => {
      const reason = errorText(e);
      this.logger.warn(`move of ${id} failed: ${reason}`);
      onLateFailure(reason);
    });
    return pending;
  }

  private async withRetries<T>(run: () => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await run();
      } catch (e) {
        if (attempt >= 3) throw e;
        await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs * attempt));
      }
    }
  }

  private async freeIngressName(
    namespace: string,
    name: string,
    except: Prisma.IngressWhereInput = {}
  ): Promise<string> {
    let candidate = name;
    for (let counter = 1; ; counter += 1) {
      const clash = await this.prisma.ingress.findFirst({
        where: { namespace, name: candidate, ...except },
        select: { id: true }
      });
      if (!clash) return candidate;
      candidate = truncateK8sName(`${name}-${counter}`);
    }
  }

  private async registryCredentialPlan(
    deployment: { projectId: string; image: string | null; githubRepo: string | null },
    destProjectId: string
  ): Promise<{
    copy: { registry: string; username: string } | null;
    kept: { registry: string; username: string } | null;
    leftBehind: string[];
  }> {
    const nothing = { copy: null, kept: null, leftBehind: [] };
    if (deployment.projectId === destProjectId) return nothing;
    const select = { registry: true, username: true } as const;
    const [source, dest] = await Promise.all([
      this.prisma.registryCredential.findMany({
        where: { projectId: deployment.projectId },
        select,
        orderBy: { registry: 'asc' }
      }),
      this.prisma.registryCredential.findMany({ where: { projectId: destProjectId }, select })
    ]);
    const existing = new Map(dest.map((c) => [c.registry, c.username]));
    const host = deployment.image ? imageRegistryHost(deployment.image) : null;
    const needed = source.find((c) => c.registry === host) ?? null;
    const taken = needed ? existing.get(needed.registry) : undefined;
    return {
      copy:
        needed && taken === undefined
          ? { registry: needed.registry, username: needed.username }
          : null,
      kept:
        needed && taken !== undefined && taken !== needed.username
          ? { registry: needed.registry, username: taken }
          : null,
      leftBehind: deployment.githubRepo
        ? source
            .filter((c) => c.registry !== host && !existing.has(c.registry))
            .map((c) => c.registry)
        : []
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
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    const plan = await this.planDeploymentMove(
      deployment,
      destProject,
      destEnv,
      visible,
      input.name
    );
    if (plan.blockers.length > 0) {
      throw new BadRequestException(plan.blockers[0]);
    }
    const move = await this.stageDeploymentMove(
      deployment,
      destProject,
      destEnv,
      plan.proposedName,
      user
    );
    const result = {
      id: deployment.id,
      name: plan.proposedName,
      projectId: destProject.id,
      projectSlug: destProject.slug,
      environmentId: destEnv.id,
      namespace: destEnv.namespace,
      organizationSlug: destProject.organization.slug,
      copiedRegistryCredentials: move.copiedRegistryCredentials
    };
    return this.settleOrDefer(
      deployment.id,
      async () => {
        await this.runMoves([move], {
          from: deployment.projectId,
          to: destProject.id,
          organizationId: deployment.project.organizationId
        });
        return result;
      },
      { ...result, pending: true },
      (reason) => {
        void this.audit.log({
          action: 'deployment.move.failed',
          actorUserId: user.id,
          actorEmail: user.email ?? undefined,
          organizationId: destProject.organizationId,
          projectId: deployment.projectId,
          deploymentId: deployment.id,
          targetType: 'deployment',
          targetId: deployment.id,
          targetLabel: deployment.name,
          metadata: { toProjectId: destProject.id, reason: reason.slice(0, 500) }
        });
      }
    );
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
    visible: (projectId: string) => boolean,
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
        title: 'Read-only while it moves',
        detail: `Apps can read but not write while Orchard copies the data into ${destProject.name}. The internal hostname changes, and the old copy is kept, stopped, for 24 hours.`
      });
    }

    const boundRows = await this.prisma.resourceBinding.findMany({
      where: {
        resourceType: 'database',
        resourceId: database.id,
        deployment: { project: { organizationId: destProject.organizationId } }
      },
      select: {
        deployment: { select: { id: true, name: true, displayName: true, projectId: true } }
      }
    });
    const boundApps = boundRows.map((r) => ({
      id: r.deployment.id,
      name: r.deployment.displayName ?? r.deployment.name,
      projectId: r.deployment.projectId
    }));
    const inbound = boundApps.filter((d) => d.projectId !== destProject.id);
    if (inbound.length > 0 && database.mode === 'cnpg') {
      warnings.push({
        code: 'inbound_bindings',
        title: 'Apps in other projects connect here',
        detail: `These apps will lose private access until they move to ${destProject.name} too: ${nameList(inbound, visible)}.`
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
        detail: `Update these apps' environment variables after the move: ${nameList(
          staleDeployments.map((d) => ({
            name: `${d.name} (${d.envKeys.join(', ')})`,
            projectId: d.projectId
          })),
          visible
        )}.`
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
      blockers.push(
        `This database doesn't fit in ${destProject.name}'s quota. Raise the project's limits or free up room first.`
      );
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
        detail: nameList(boundApps, visible)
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
      staleDeployments: staleDeployments.filter((d) => visible(d.projectId)),
      affectedBindings: {
        outbound: [],
        inbound: inbound
          .filter((d) => visible(d.projectId))
          .map((d) => ({ deploymentId: d.id, deploymentName: d.name }))
      },
      quota
    };
  }

  async previewDatabaseMove(
    databaseId: string,
    input: MoveInput,
    clerkId: string,
    userData?: UserData
  ): Promise<MovePreview> {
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
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    return this.planDatabaseMove(database, destProject, destEnv, visible, input.name);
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
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    const plan = await this.planDatabaseMove(database, destProject, destEnv, visible, input.name);
    if (plan.blockers.length > 0) {
      throw new BadRequestException(plan.blockers[0]);
    }

    if (database.mode !== 'cnpg') {
      const oldProjectId = database.projectId;
      await this.prisma.$transaction(async (tx) => {
        await assertProjectsInOrg(
          tx,
          [oldProjectId, destProject.id],
          database.project.organizationId
        );
        await tx.database.update({
          where: { id: database.id, projectId: oldProjectId },
          data: {
            projectId: destProject.id,
            environmentId: destEnv.id,
            name: plan.proposedName,
            templateInstanceId: null
          }
        });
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
    await this.requireEditOn(job.projectId, `Job ${jobId}`, 'job', clerkId, userData);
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
    const user = await this.requireEditOn(job.projectId, `Job ${jobId}`, 'job', clerkId, userData);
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
    const { JobsOrchestratorService } = await import('../jobs/jobs-orchestrator.service.js');
    const orchestrator = this.moduleRef?.get(JobsOrchestratorService, { strict: false });
    await orchestrator?.teardownJob({ id: job.id, project: oldProject }, { strict: true });
    const switchJob = async (tx: Prisma.TransactionClient) => {
      await assertProjectsInOrg(tx, [oldProject.id, destProject.id], oldProject.organizationId);
      const activeRun = await tx.jobRun.findFirst({
        where: { jobId: job.id, status: { in: ACTIVE_JOB_RUN_STATUSES } },
        select: { id: true }
      });
      if (activeRun) {
        throw new ConflictException('A run started while this job was moving. Try again.');
      }
      await tx.job.update({
        where: { id: job.id, projectId: oldProject.id },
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
    };
    await this.prisma.$transaction(switchJob).catch(async (err) => {
      await orchestrator
        ?.syncCronJob(job.id, { recreate: true })
        .catch((e: any) =>
          this.logger.error(`restoring the schedule of ${job.id} failed: ${e?.message ?? e}`)
        );
      throw err;
    });
    if (orchestrator) {
      await this.withRetries(() => orchestrator.syncCronJob(job.id, { recreate: true })).catch(
        (e: any) => this.logger.error(`sync moved job ${job.id} failed: ${e?.message ?? e}`)
      );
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
    visible: (projectId: string) => boolean,
    requestedName?: string
  ): Promise<{
    preview: MovePreview;
    childPlans: { deployment: LoadedDeployment; proposedName: string }[];
  }> {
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
    const childPlans: { deployment: LoadedDeployment; proposedName: string }[] = [];
    const warningsByCode = new Map<string, MoveWarning>();
    const requested = { cpuMilli: 0, memoryBytes: 0, pods: 0 };
    const missingSharedSet = new Set<string>();
    const items: MovePreviewItem[] = [];

    for (const childRef of stack.deployments) {
      const child = await this.loadDeploymentForMove(childRef.id);
      const childPreview = await this.planDeploymentMove(
        child,
        destProject,
        destEnv,
        visible,
        undefined,
        { fromComposeStack: true, movingDeploymentIds: siblingIds }
      );
      childPlans.push({ deployment: child, proposedName: childPreview.proposedName });
      if (childPreview.quota) {
        requested.cpuMilli += childPreview.quota.requestedCpuMilli;
        requested.memoryBytes += childPreview.quota.requestedMemoryBytes;
        requested.pods += child.stopped ? 0 : Math.max(1, child.replicas ?? 1);
      }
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
        const seen = warningsByCode.get(w.code);
        if (!seen) {
          const merged = { ...w };
          warningsByCode.set(w.code, merged);
          warnings.push(merged);
        } else if (!seen.detail.includes(w.detail)) {
          seen.detail = `${seen.detail} ${w.detail}`;
        }
      }
      for (const k of childPreview.missingSharedVars ?? []) {
        missingSharedSet.add(k);
      }
    }

    if (blockers.length === 0 && childPlans.length > 1) {
      const quota = await this.checkDestinationQuota(
        stack.project,
        destProject,
        requested.cpuMilli,
        requested.memoryBytes,
        requested.pods
      );
      if (quota?.willExceed) {
        blockers.push(
          `This compose stack doesn't fit in ${destProject.name}'s quota. Raise the project's limits or free up room first.`
        );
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
    const user = await this.requireEditOn(
      stack.projectId,
      `Compose stack ${stackId}`,
      'compose stack',
      clerkId,
      userData
    );
    const { destProject, destEnv } = await this.resolveDestination(
      stack.project,
      input,
      clerkId,
      userData
    );
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    const { preview } = await this.planComposeStackMove(
      stack,
      destProject,
      destEnv,
      visible,
      input.name
    );
    return preview;
  }

  async moveComposeStack(stackId: string, input: MoveInput, clerkId: string, userData?: UserData) {
    const stack = await this.loadComposeStackForMove(stackId);
    const user = await this.requireEditOn(
      stack.projectId,
      `Compose stack ${stackId}`,
      'compose stack',
      clerkId,
      userData
    );
    const { destProject, destEnv } = await this.resolveDestination(
      stack.project,
      input,
      clerkId,
      userData
    );
    const visible = await this.projectAccess.visibleProjects(destProject.organizationId, user.id);
    const { preview, childPlans } = await this.planComposeStackMove(
      stack,
      destProject,
      destEnv,
      visible,
      input.name
    );
    if (preview.blockers.length > 0) {
      throw new BadRequestException(preview.blockers[0]);
    }

    const oldProjectId = stack.projectId;
    const srcNs = stack.environment?.namespace ?? stack.project.namespace;
    const destNs = destEnv.namespace;
    const siblingIds = new Set(childPlans.map((child) => child.deployment.id));
    const moves: StagedMove[] = [];
    for (const child of childPlans) {
      moves.push(
        await this.stageDeploymentMove(
          child.deployment,
          destProject,
          destEnv,
          child.proposedName,
          user,
          siblingIds
        )
      );
    }
    const aliases = planComposeAliases(
      childPlans.map(({ deployment, proposedName }) => ({
        name: proposedName,
        composeServiceName: deployment.composeServiceName,
        services: deployment.services
      }))
    );
    const result = {
      id: stack.id,
      name: preview.proposedName,
      projectId: destProject.id,
      projectSlug: destProject.slug,
      environmentId: destEnv.id,
      movedDeployments: childPlans.length,
      organizationSlug: destProject.organization.slug
    };

    const run = async () => {
      await this.runMoves(
        moves,
        {
          from: oldProjectId,
          to: destProject.id,
          organizationId: stack.project.organizationId
        },
        {
          afterStart: async () => {
            if (aliases.length === 0) return;
            const { conflicts } = await this.k8sWorkload.syncComposeAliases(
              destNs,
              stack.id,
              aliases
            );
            if (conflicts.length > 0) {
              throw new BadRequestException(aliasConflictMessage(conflicts));
            }
          },
          commit: async (tx) => {
            const children = await tx.deployment.findMany({
              where: { composeStackId: stack.id },
              select: { id: true }
            });
            if (!sameIds(children, stack.deployments)) {
              throw new ConflictException('This compose stack changed while it moved. Try again.');
            }
            await tx.composeStack.update({
              where: { id: stack.id, projectId: oldProjectId },
              data: {
                projectId: destProject.id,
                environmentId: destEnv.id,
                name: preview.proposedName
              }
            });
          },
          rollback: () => this.k8sWorkload.syncComposeAliases(destNs, stack.id, [])
        }
      );
      await this.withRetries(() => this.k8sWorkload.syncComposeAliases(srcNs, stack.id, [])).catch(
        (e) =>
          this.logger.error(`clearing old names of stack ${stack.id} failed: ${e?.message ?? e}`)
      );

      for (const projectId of new Set([destProject.id, oldProjectId])) {
        this.orgEvents.emit({
          organizationId: destProject.organizationId,
          type: 'project.changed',
          id: projectId,
          projectId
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
      return result;
    };

    return this.settleOrDefer(stack.id, run, { ...result, pending: true }, (reason) => {
      void this.audit.log({
        action: 'compose_stack.move.failed',
        actorUserId: user.id,
        actorEmail: user.email ?? undefined,
        organizationId: destProject.organizationId,
        projectId: oldProjectId,
        targetType: 'compose_stack',
        targetId: stack.id,
        targetLabel: stack.name,
        metadata: { toProjectId: destProject.id, reason: reason.slice(0, 500) }
      });
    });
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

    const { access: destAccess } = await this.projectAccess
      .assertProjectView(destDeployment.projectId, clerkId, userData)
      .catch((e) => {
        throw e instanceof NotFoundException
          ? new NotFoundException('Destination deployment not found')
          : e;
      });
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
    await this.requireEditOn(ing.projectId, `Domain ${ingressId}`, 'domain', clerkId, userData);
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
    const user = await this.requireEditOn(
      ing.projectId,
      `Domain ${ingressId}`,
      'domain',
      clerkId,
      userData
    );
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
      where: { namespace: srcNs, name: ing.name, id: { not: ing.id } },
      include: { service: true }
    });
    const updatesInPlace = srcNs === destNs && siblingRows.length === 0;
    const newIngName = updatesInPlace
      ? ing.name
      : await this.freeIngressName(destNs, ing.name, { id: { not: ing.id } });
    const inPlace = new Set([ing.name]);
    let routed = false;
    const restore = async () => {
      if (!updatesInPlace) {
        if (!routed) return;
        await this.k8sNetwork.deleteIngress(destNs, newIngName);
        return;
      }
      await this.ingress.recreateIngressesInNamespace(
        srcNs,
        srcNs,
        [
          ingressPlanRow(ing, ing.name, {
            port: ing.servicePort ?? ing.service?.port ?? null,
            name: ing.service?.name ?? null
          })
        ],
        inPlace
      );
    };

    let updated: Awaited<ReturnType<typeof this.prisma.ingress.update>>;
    try {
      await this.ingress.recreateIngressesInNamespace(
        srcNs,
        destNs,
        [ingressPlanRow(ing, newIngName, { port: targetPort, name: targetService.name })],
        updatesInPlace ? inPlace : undefined
      );
      routed = true;
      updated = await this.prisma.$transaction(async (tx) => {
        await assertProjectsInOrg(
          tx,
          [oldProjectId, destDeployment.projectId],
          ing.project.organizationId
        );
        const target = await tx.service.findFirst({
          where: {
            id: targetService.id,
            deploymentId: destDeployment.id,
            deployment: { projectId: destDeployment.projectId, namespace: destNs }
          },
          select: { id: true }
        });
        if (!target) {
          throw new ConflictException('The destination app changed while this moved. Try again.');
        }
        return tx.ingress.update({
          where: { id: ing.id, projectId: oldProjectId, namespace: srcNs, name: ing.name },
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
      });
    } catch (err) {
      await this.withRetries(restore).catch((e) =>
        this.logger.error(`restoring ${srcNs}/${ing.name} failed: ${e?.message ?? e}`)
      );
      throw err;
    }

    if (!updatesInPlace) {
      await this.withRetries(async () => {
        if (siblingRows.length === 0) {
          await this.k8sNetwork.deleteIngress(srcNs, ing.name);
          await this.ingress.clearFailedSync(srcNs, ing.name);
          return;
        }
        await this.ingress.recreateIngressesInNamespace(
          srcNs,
          srcNs,
          siblingRows.map((row) =>
            ingressPlanRow(row, row.name, {
              port: row.servicePort ?? row.service?.port ?? null,
              name: row.service?.name ?? null
            })
          ),
          inPlace
        );
      }).catch((e) =>
        this.logger.error(`removing the old route ${srcNs}/${ing.name} failed: ${e?.message ?? e}`)
      );
    }
    if (srcNs !== destNs && ing.tlsSecretName) {
      void this.k8sNetwork
        .reconcileWildcardSecrets()
        .catch((e) => this.logger.warn(`copying wildcard certificates failed: ${e?.message ?? e}`));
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
