import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  GatewayTimeoutException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException
} from '@nestjs/common';
import { PassThrough } from 'node:stream';
import * as k8s from '@kubernetes/client-node';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ClusterRegistryService } from '../kubernetes/cluster-registry.service';
import { k8sErrorMessage } from '../kubernetes/k8s-error';
import { psqlPodState } from '../kubernetes/psql-session';
import {
  RelayTimeout,
  relayRequest,
  type RelayedResponse,
  type RequestChannel
} from '../kubernetes/relayed-request';
import {
  REQUEST_CONTAINER,
  REQUEST_POD_SELECTOR,
  isStaleRequestPod,
  requestCommand,
  requestPod,
  requestPodName
} from '../kubernetes/request-pod';
import { ProjectAccessService } from './project-access.service';
import { resolveNamespaceScope } from './namespace-scope';

export interface RequestClusterPort {
  listPods(namespace: string): Promise<k8s.V1Pod[]>;
  createPod(namespace: string, pod: k8s.V1Pod): Promise<void>;
  readPod(namespace: string, name: string): Promise<k8s.V1Pod>;
  deletePod(namespace: string, name: string): Promise<void>;
  open(namespace: string, pod: string, command: string[]): Promise<RequestChannel>;
}

export interface AppRequestInput {
  path?: unknown;
  method?: unknown;
  host?: unknown;
}

export interface AppResponse extends RelayedResponse {
  method: string;
  url: string;
  host: string;
}

const READY_TIMEOUT_MS = 30_000;
const READY_POLL_MS = 500;
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_CONCURRENT = 3;
const MAX_STDERR_CHARS = 4096;
const METHODS = new Set(['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']);
const PATH_RE = /^\/[\x21\x22\x24-\x7e]{0,8191}$/;
const HOST_RE = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?(?::\d{1,5})?$/i;

export function parseAppRequest(input: AppRequestInput | undefined): {
  path: string;
  method: string;
  host: string | null;
} {
  const path = input?.path;
  if (typeof path !== 'string' || !PATH_RE.test(path)) {
    throw new BadRequestException(
      'path must start with / and contain no spaces, # or unescaped non-ASCII characters'
    );
  }
  const method = input?.method ?? 'GET';
  if (typeof method !== 'string' || !METHODS.has(method.toUpperCase())) {
    throw new BadRequestException(`method must be one of ${[...METHODS].join(', ')}`);
  }
  const target = { path, method: method.toUpperCase() };
  const host = input?.host ?? null;
  if (host === null) return { ...target, host: null };
  if (typeof host !== 'string' || !HOST_RE.test(host)) {
    throw new BadRequestException('host must be a hostname, with an optional port');
  }
  return { ...target, host };
}

interface ServiceRow {
  name: string;
  port: number;
  protocol: string;
  ports: { port: number; protocol: string }[];
}

export function requestTarget(
  deploymentName: string,
  services: ServiceRow[]
): { service: string; port: number } | null {
  const ordered = [
    ...services.filter((s) => s.name === deploymentName),
    ...services.filter((s) => s.name !== deploymentName)
  ];
  for (const service of ordered) {
    const port = [service, ...service.ports].find((p) => p.protocol === 'TCP')?.port;
    if (port) return { service: service.name, port };
  }
  return null;
}

export function kubeRequestCluster(kc: k8s.KubeConfig): RequestClusterPort {
  const core = () => kc.makeApiClient(k8s.CoreV1Api);
  return {
    async listPods(namespace) {
      const { body } = await core().listNamespacedPod(
        namespace,
        undefined,
        undefined,
        undefined,
        undefined,
        REQUEST_POD_SELECTOR
      );
      return body.items;
    },
    async createPod(namespace, pod) {
      await core().createNamespacedPod(namespace, pod);
    },
    async readPod(namespace, name) {
      return (await core().readNamespacedPod(name, namespace)).body;
    },
    async deletePod(namespace, name) {
      await core().deleteNamespacedPod(name, namespace, undefined, undefined, 0);
    },
    async open(namespace, pod, command) {
      const stdin = new PassThrough();
      const stdout = new PassThrough();
      const stderr = new PassThrough();
      let errors = '';
      stderr.on('data', (chunk: Buffer) => {
        if (errors.length < MAX_STDERR_CHARS) errors += chunk.toString('utf8');
      });
      const socket = await new k8s.Exec(kc).exec(
        namespace,
        pod,
        REQUEST_CONTAINER,
        command,
        stdout,
        stderr,
        stdin,
        false
      );
      socket.on('close', () => {
        if (!stdout.writableEnded) stdout.end();
      });
      return { stdin, stdout, stderr: () => errors, close: () => socket.terminate() };
    }
  };
}

function connectFailure(stderr: string, target: string): string | null {
  if (/connection refused/i.test(stderr)) {
    return `Nothing accepted the connection on ${target}. Check that the app is running, ready and listening on the port its service targets.`;
  }
  if (/name or service not known|name resolution/i.test(stderr)) {
    return `${target} does not resolve inside the cluster, so the service may not exist yet.`;
  }
  if (/timed out|no route to host|unreachable/i.test(stderr)) {
    return `${target} could not be reached from inside the namespace.`;
  }
  return null;
}

@Injectable()
export class DeploymentRequestService {
  private readonly logger = new Logger(DeploymentRequestService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly clusters: ClusterRegistryService,
    private readonly audit: AuditService
  ) {}

  protected async cluster(namespace: string): Promise<RequestClusterPort> {
    return kubeRequestCluster(await this.clusters.kcFor(namespace));
  }

  protected delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async send(
    deploymentId: string,
    input: AppRequestInput | undefined,
    clerkId: string,
    userData?: any
  ): Promise<AppResponse> {
    const { user, deployment: owner } = await this.access.assertDeploymentView(
      deploymentId,
      clerkId,
      userData
    );
    await this.access.assertProjectEditAccess(
      owner.projectId,
      clerkId,
      userData,
      'send requests to this app'
    );
    const { path, method, host: hostHeader } = parseAppRequest(input);

    const deployment = await this.prisma.deployment.findUnique({
      where: { id: owner.id },
      select: {
        name: true,
        namespace: true,
        stopped: true,
        services: {
          orderBy: { createdAt: 'asc' },
          select: {
            name: true,
            port: true,
            protocol: true,
            ports: { select: { port: true, protocol: true } }
          }
        }
      }
    });
    const scope = await resolveNamespaceScope(this.prisma, deployment?.namespace);
    if (!deployment || scope?.projectId !== owner.projectId) {
      throw new NotFoundException(`Deployment ${deploymentId} not found`);
    }
    if (deployment.stopped) {
      throw new ConflictException('The deployment is stopped. Start it before you send a request.');
    }
    const target = requestTarget(deployment.name, deployment.services);
    if (!target) {
      throw new BadRequestException('This deployment has no service with a TCP port');
    }

    const { namespace } = deployment;
    const address = `${target.service}.${namespace}.svc.cluster.local`;
    const authority = `${address}:${target.port}`;
    const host = hostHeader ?? authority;
    const cluster = await this.cluster(namespace);
    await this.makeRoom(cluster, namespace);

    const pod = requestPodName();
    let status: number | null = null;
    let opened = false;
    try {
      await this.start(cluster, namespace, pod);
      opened = true;
      const response = await this.relay(cluster, namespace, pod, target.port, address, {
        method,
        path,
        host
      });
      status = response.status;
      return { method, url: `http://${authority}${path}`, host, ...response };
    } finally {
      await cluster.deletePod(namespace, pod).catch((err) => {
        if (err?.response?.statusCode === 404) return;
        this.logger.warn(`delete request pod ${namespace}/${pod} failed: ${k8sErrorMessage(err)}`);
      });
      if (opened) {
        void this.audit.log({
          action: 'deployment.request.sent',
          actorUserId: user.id,
          actorEmail: user.email,
          organizationId: owner.project.organizationId,
          projectId: owner.projectId,
          deploymentId: owner.id,
          targetType: 'deployment',
          targetId: owner.id,
          targetLabel: deployment.name,
          metadata: { method, path: path.split('?')[0], host, status }
        });
      }
    }
  }

  private async makeRoom(cluster: RequestClusterPort, namespace: string): Promise<void> {
    const pods = await cluster.listPods(namespace);
    const stale = pods.filter((pod) => isStaleRequestPod(pod, Date.now()));
    await Promise.all(
      stale.map((pod) => cluster.deletePod(namespace, pod.metadata!.name!).catch(() => {}))
    );
    if (pods.length - stale.length >= MAX_CONCURRENT) {
      throw new HttpException(
        'Too many requests are already running in this environment; try again in a moment',
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }

  private async start(cluster: RequestClusterPort, namespace: string, name: string) {
    const runtimeClassName = await this.clusters.settingFor(namespace, 'tenantRuntimeClass');
    try {
      await cluster.createPod(namespace, requestPod({ name, namespace, runtimeClassName }));
    } catch (err) {
      throw new ServiceUnavailableException(
        `The request pod could not be created: ${k8sErrorMessage(err)}`
      );
    }
    const deadline = Date.now() + READY_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const state = psqlPodState(await cluster.readPod(namespace, name));
      if (state.state === 'ready') return;
      if (state.state === 'failed') {
        throw new ServiceUnavailableException(`The request pod could not start: ${state.reason}`);
      }
      await this.delay(READY_POLL_MS);
    }
    throw new GatewayTimeoutException(
      'The request pod did not start in time, so nothing was sent to the app. Try again: the first request on a node also pulls the image.'
    );
  }

  private async relay(
    cluster: RequestClusterPort,
    namespace: string,
    pod: string,
    port: number,
    address: string,
    request: { method: string; path: string; host: string }
  ): Promise<RelayedResponse> {
    const seconds = Math.ceil(REQUEST_TIMEOUT_MS / 1000);
    let channel: RequestChannel;
    try {
      channel = await cluster.open(namespace, pod, requestCommand(address, port, seconds));
    } catch (err) {
      throw new ServiceUnavailableException(
        `The request pod could not be reached, so nothing was sent to the app: ${k8sErrorMessage(err)}`
      );
    }
    try {
      return await relayRequest(channel, {
        ...request,
        timeoutMs: REQUEST_TIMEOUT_MS,
        maxBodyBytes: MAX_BODY_BYTES
      });
    } catch (err) {
      const reason = connectFailure(channel.stderr(), `${address}:${port}`);
      if (reason) throw new BadGatewayException(reason);
      if (err instanceof RelayTimeout) {
        throw new GatewayTimeoutException(
          `The app did not answer within ${seconds} seconds. It may still have handled the request.`
        );
      }
      throw new BadGatewayException(
        `The app did not send a complete HTTP response (${err instanceof Error ? err.message : err}). It may still have handled the request.`
      );
    }
  }
}
