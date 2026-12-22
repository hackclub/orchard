import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import * as k8s from '@kubernetes/client-node';
import type { DatabaseOperation, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { LeaderElectionService } from '../events/leader-election.service';
import { ClusterRegistryService } from '../kubernetes/cluster-registry.service';
import {
  assertCopyConnection,
  COPY_CONTAINER,
  COPY_DEADLINE_SECONDS,
  COPY_LABEL,
  copyJobName,
  copyPod,
  copySecret,
  copySourcePolicy,
  driftSummary,
  parseCopyLog,
  type CopyConnection
} from '../kubernetes/database-copy';
import {
  COPY_INFO_SQL,
  extensionInstallSql,
  matchExcludedTables,
  parseCopyInfo,
  resetSql,
  type CopyDatabaseInfo
} from '../kubernetes/database-copy-sql';
import { k8sErrorMessage } from '../kubernetes/k8s-error';
import { K8sCnpgService } from '../kubernetes/k8s-cnpg.service';
import { K8sNetworkService } from '../kubernetes/k8s-network.service';
import { ALLOWED_EXTENSIONS } from '../kubernetes/postgres-extensions';
import { PrismaService } from '../prisma/prisma.service';
import { DatabaseCheckpointsService } from './database-checkpoints.service';
import { DatabaseOperationsService, type OperationSource } from './database-operations.service';
import { DatabasesService } from './databases.service';
import { resolveNamespaceScope } from './namespace-scope';
import { ProjectAccessService } from './project-access.service';
import { formatBytes, parseStorageSize } from './projects.utils';

const ACTIVE = ['pending', 'running'];
const START_GRACE_MS = 10 * 60_000;
const SWEEP_MS = 120_000;
const MAX_PATTERNS = 100;
const NOTHING_CHANGED = "The target's data wasn't changed.";

export interface CopyRequest {
  sourceDatabaseId?: string;
  sourceUrl?: string;
  excludeTableData?: string[];
  verifyCounts?: boolean;
  replace?: boolean;
}

interface CopyJob {
  job: string;
  sourceNamespace: string | null;
  source: { databaseId: string; name: string } | { host: string; database: string };
  replace: boolean;
  verifyCounts: boolean;
  excludedTables: string[];
  skippedEventTriggers: string[];
  checkpointId: string | null;
}

interface CopySource {
  connection: CopyConnection;
  info: CopyDatabaseInfo;
  namespace: string | null;
  clusterName: string | null;
  summary: CopyJob['source'];
}

interface LaunchInput {
  place: { namespace: string; clusterName: string };
  source: CopySource;
  target: CopyConnection;
  image: string;
  excluded: { schema: string; name: string }[];
}

export interface CopyClusterPort {
  createPod(namespace: string, pod: k8s.V1Pod): Promise<k8s.V1Pod>;
  createSecret(namespace: string, secret: k8s.V1Secret): Promise<void>;
  readPod(namespace: string, name: string): Promise<k8s.V1Pod | null>;
  readLog(namespace: string, name: string): Promise<string>;
  deletePod(namespace: string, name: string): Promise<void>;
  deleteSecret(namespace: string, name: string): Promise<void>;
  listPods(): Promise<k8s.V1Pod[]>;
  listPolicies(): Promise<k8s.V1NetworkPolicy[]>;
}

function statusOf(err: unknown): number | undefined {
  const e = err as { response?: { statusCode?: number }; statusCode?: number };
  return e?.response?.statusCode ?? e?.statusCode;
}

export function kubeCopyCluster(kc: k8s.KubeConfig): CopyClusterPort {
  const core = () => kc.makeApiClient(k8s.CoreV1Api);
  const net = () => kc.makeApiClient(k8s.NetworkingV1Api);
  const ignore404 = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (err) {
      if (statusOf(err) !== 404) throw err;
    }
  };
  return {
    async createPod(namespace, pod) {
      return (await core().createNamespacedPod(namespace, pod)).body;
    },
    async createSecret(namespace, secret) {
      await core().createNamespacedSecret(namespace, secret);
    },
    async readPod(namespace, name) {
      try {
        return (await core().readNamespacedPod(name, namespace)).body;
      } catch (err) {
        if (statusOf(err) === 404) return null;
        throw err;
      }
    },
    async readLog(namespace, name) {
      return (await core().readNamespacedPodLog(name, namespace, COPY_CONTAINER)).body ?? '';
    },
    async deletePod(namespace, name) {
      await ignore404(core().deleteNamespacedPod(name, namespace, undefined, undefined, 0));
    },
    async deleteSecret(namespace, name) {
      await ignore404(core().deleteNamespacedSecret(name, namespace));
    },
    async listPods() {
      return (
        (await core().listPodForAllNamespaces(undefined, undefined, undefined, COPY_LABEL)).body
          .items ?? []
      );
    },
    async listPolicies() {
      return (
        (await net().listNetworkPolicyForAllNamespaces(undefined, undefined, undefined, COPY_LABEL))
          .body.items ?? []
      );
    }
  };
}

function quote(names: string[]): string {
  return names.join(', ');
}

@Injectable()
export class DatabaseCopyService {
  private readonly logger = new Logger(DatabaseCopyService.name);

  private sweeping = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: ProjectAccessService,
    private readonly databases: DatabasesService,
    private readonly operations: DatabaseOperationsService,
    private readonly checkpoints: DatabaseCheckpointsService,
    private readonly k8sCnpg: K8sCnpgService,
    private readonly network: K8sNetworkService,
    private readonly clusters: ClusterRegistryService,
    private readonly audit: AuditService,
    private readonly leader: LeaderElectionService
  ) {}

  protected async cluster(namespace: string): Promise<CopyClusterPort> {
    return kubeCopyCluster(await this.clusters.kcFor(namespace));
  }

  protected sweepTargets(): { clusterId: string; port: CopyClusterPort }[] {
    return this.clusters.usableIds().flatMap((clusterId) => {
      const kc = this.clusters.kc(clusterId);
      return kc ? [{ clusterId, port: kubeCopyCluster(kc) }] : [];
    });
  }

  private async authorize(databaseId: string, clerkId: string, userData?: any) {
    const { user, database } = await this.access.assertDatabaseEditor(
      databaseId,
      clerkId,
      userData
    );
    return { user, database };
  }

  private async dedicated(database: any, role: string) {
    const { mode, namespace, clusterName } = database;
    if (mode !== 'cnpg' || !namespace || !clusterName) {
      throw new BadRequestException(`The ${role} has to be a dedicated database`);
    }
    const scope = await resolveNamespaceScope(this.prisma, namespace);
    if (!scope || scope.projectId !== database.project.id) {
      throw new NotFoundException('Database not found');
    }
    if (database.status !== 'ready' && database.status !== 'running') {
      throw new BadRequestException(`The ${role} has to be running`);
    }
    return { namespace: String(namespace), clusterName: String(clusterName) };
  }

  private assertErasable(database: { name: string; deletionProtection: boolean }) {
    if (database.deletionProtection) {
      throw new BadRequestException(
        `${database.name} has deletion protection on. Turn it off in its settings first.`
      );
    }
  }

  private async inspect(
    place: { namespace: string; clusterName: string },
    dbName: string,
    role: string
  ): Promise<CopyDatabaseInfo> {
    const out = await this.k8sCnpg.runPsqlInCnpg(
      place.namespace,
      place.clusterName,
      dbName,
      COPY_INFO_SQL,
      { tuplesOnly: true, catalogOnly: true }
    );
    const info = out.success ? parseCopyInfo(out.stdout) : null;
    if (!info) {
      this.logger.warn(
        `reading ${place.namespace}/${place.clusterName} failed: ${out.stderr.slice(0, 300)}`
      );
      throw new BadRequestException(`Couldn't read the ${role}. Check that it is healthy.`);
    }
    return info;
  }

  async start(targetId: string, body: CopyRequest, clerkId: string, userData?: any) {
    const { user, database: target } = await this.authorize(targetId, clerkId, userData);
    const sourceId = typeof body.sourceDatabaseId === 'string' ? body.sourceDatabaseId.trim() : '';
    const sourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim() : '';
    const sourceDatabase = sourceId
      ? (await this.authorize(sourceId, clerkId, userData)).database
      : null;
    if (!sourceId === !sourceUrl) {
      throw new BadRequestException('Pass one of sourceDatabaseId or sourceUrl');
    }
    if (sourceDatabase?.id === target.id) {
      throw new BadRequestException("A database can't be copied into itself");
    }
    const patterns = body.excludeTableData ?? [];
    if (
      !Array.isArray(patterns) ||
      patterns.length > MAX_PATTERNS ||
      patterns.some((p) => typeof p !== 'string' || !p.trim() || p.length > 200)
    ) {
      throw new BadRequestException(
        `excludeTableData has to be a list of at most ${MAX_PATTERNS} table patterns`
      );
    }
    const replace = body.replace === true;
    const verify = body.verifyCounts === true;
    const place = await this.dedicated(target, 'target');
    if (replace) this.assertErasable(target);

    const source = sourceDatabase
      ? await this.internalSource(sourceDatabase, place.namespace)
      : await this.externalSource(sourceUrl);
    const targetInfo = await this.inspect(place, target.dbName, 'target');
    const excluded = this.excludedTables(source.info, patterns);
    this.assertFits(source.info, targetInfo, excluded, target, replace);
    await this.assertExtensions(source.info, targetInfo, place, target.dbName);

    const connection = await this.databases.databaseConnection(target.id);
    if (!connection.password || !connection.host) {
      throw new BadRequestException('Database credentials are not ready yet');
    }

    const job: CopyJob = {
      job: copyJobName(),
      sourceNamespace: source.namespace !== place.namespace ? source.namespace : null,
      source: source.summary,
      replace,
      verifyCounts: verify,
      excludedTables: excluded.map((t) => `${t.schema}.${t.name}`),
      skippedEventTriggers: source.info.eventTriggers,
      checkpointId: null
    };
    const op = await this.operations.enqueue({
      kind: 'copy',
      databaseId: target.id,
      source: { ...(await this.operations.sourceFromDatabase(target.id)), dbPassword: '' },
      target: { type: 'copy' },
      request: job as unknown as Record<string, unknown>,
      requestedBy: user.id
    });
    this.log('database.copy.started', user, target, {
      operationId: op.id,
      replace,
      source: this.describe(source.summary)
    });
    if (sourceDatabase) {
      this.log('database.copied_out', user, sourceDatabase, {
        operationId: op.id,
        targetDatabaseId: target.id
      });
    }

    this.detach(
      this.begin(op, job, target.id, user.id, {
        place,
        source,
        target: {
          host: connection.host,
          port: connection.port,
          user: connection.user,
          password: connection.password,
          database: connection.database
        },
        image: this.databases.postgresImageFor(targetInfo.major),
        excluded
      })
    );
    return op;
  }

  protected detach(work: Promise<void>): void {
    work.catch((e) => this.logger.warn(`database operation failed: ${k8sErrorMessage(e)}`));
  }

  private async begin(
    op: DatabaseOperation,
    job: CopyJob,
    targetId: string,
    userId: string,
    input: LaunchInput
  ): Promise<void> {
    try {
      if (job.replace) {
        job.checkpointId = await this.checkpointBefore(targetId, 'a database copy', userId);
      }
      await this.launch(job, input);
    } catch (e) {
      await this.operations.fail(
        op,
        `The copy couldn't start: ${k8sErrorMessage(e)}. ${NOTHING_CHANGED}`
      );
      return;
    }
    const started = await this.prisma.databaseOperation.updateMany({
      where: { id: op.id, status: { in: ACTIVE } },
      data: {
        phase: 'copying',
        status: 'running',
        request: job as unknown as Prisma.InputJsonValue,
        startedAt: new Date(),
        deadlineAt: new Date(Date.now() + COPY_DEADLINE_SECONDS * 1000 + START_GRACE_MS)
      }
    });
    if (started.count === 0) await this.cleanUp(op);
  }

  private async internalSource(database: any, targetNamespace: string): Promise<CopySource> {
    const place = await this.dedicated(database, 'source');
    const [from, to] = await Promise.all([
      this.clusters.clusterOf(place.namespace),
      this.clusters.clusterOf(targetNamespace)
    ]);
    if (from !== to) {
      throw new BadRequestException(
        "These databases are on different clusters, so they can't reach each other internally. Turn on public access for the source and pass its public URL instead."
      );
    }
    const info = await this.inspect(place, database.dbName, 'source');
    const connection = await this.databases.databaseConnection(database.id);
    if (!connection.password || !connection.host) {
      throw new BadRequestException("The source's credentials are not ready yet");
    }
    return {
      connection: {
        host: connection.host,
        port: connection.port,
        user: connection.user,
        password: connection.password,
        database: connection.database
      },
      info,
      namespace: place.namespace,
      clusterName: place.clusterName,
      summary: { databaseId: database.id, name: database.name }
    };
  }

  private async externalSource(url: string): Promise<CopySource> {
    const { source, probe } = await this.databases.inspectImportSource(url, COPY_INFO_SQL);
    const invalid = assertCopyConnection(source);
    if (invalid) throw new BadRequestException(invalid);
    const info = parseCopyInfo(probe);
    if (!info) throw new BadRequestException("Couldn't read the source database's tables");
    return {
      connection: source,
      info,
      namespace: null,
      clusterName: null,
      summary: { host: source.host, database: source.database }
    };
  }

  private excludedTables(info: CopyDatabaseInfo, patterns: string[]) {
    const { excluded, invalid, unmatched } = matchExcludedTables(
      info.tables,
      patterns.map((p) => p.trim())
    );
    if (invalid.length) {
      throw new BadRequestException(
        `These table patterns aren't valid: ${quote(invalid)}. Use table or schema.table, with * and ? as wildcards.`
      );
    }
    if (unmatched.length) {
      throw new BadRequestException(`No table in the source matches ${quote(unmatched)}`);
    }
    return excluded;
  }

  private assertFits(
    source: CopyDatabaseInfo,
    target: CopyDatabaseInfo,
    excluded: { id: string }[],
    database: { storageSize: string | null },
    replace: boolean
  ) {
    if (source.major > target.major) {
      throw new BadRequestException(
        `The source runs Postgres ${source.major} and the target runs ${target.major}. Upgrade the target to ${source.major} or newer first.`
      );
    }
    if (!replace && target.relations > 0) {
      throw new BadRequestException(
        `The target already has ${target.relations} tables, views or sequences. Pass replace to delete them first, or copy into an empty database.`
      );
    }
    const skipped = new Set(excluded.map((t) => t.id));
    const bytes = source.tables
      .filter((t) => !skipped.has(t.id))
      .reduce((sum, t) => sum + t.bytes, 0);
    const storage = parseStorageSize(database.storageSize || '1Gi');
    if (storage != null && bytes + target.sizeBytes > storage * 0.9) {
      const advice = replace
        ? ' The old data stays on the volume until the copy commits, so you can also reset the target first and then copy without replace.'
        : '';
      throw new BadRequestException(
        `The copy needs ${formatBytes(bytes)} next to the ${formatBytes(target.sizeBytes)} already on the target's ${formatBytes(storage)} volume. Expand its storage first.${advice}`
      );
    }
  }

  private async assertExtensions(
    source: CopyDatabaseInfo,
    target: CopyDatabaseInfo,
    place: { namespace: string; clusterName: string },
    dbName: string
  ) {
    if (!source.extensions.length) return;
    const installed = new Map(target.extensions.map((e) => [e.name, e.schema]));
    const missing = source.extensions.filter((e) => !installed.has(e.name));
    const refused = missing.filter((e) => !ALLOWED_EXTENSIONS.has(e.name)).map((e) => e.name);
    if (refused.length) {
      throw new BadRequestException(
        `The source uses extensions Orchard doesn't allow: ${quote(refused)}. Drop them from the source, then copy again. ${NOTHING_CHANGED}`
      );
    }
    if (missing.length) {
      const available = new Set(
        (await this.k8sCnpg.listCnpgExtensions(place.namespace, place.clusterName, dbName)).map(
          (e) => e.name
        )
      );
      const absent = missing.filter((e) => !available.has(e.name)).map((e) => e.name);
      if (absent.length) {
        throw new BadRequestException(
          `The target's Postgres image doesn't include these extensions the source uses: ${quote(absent)}. ${NOTHING_CHANGED}`
        );
      }
    }
    const moved = source.extensions.filter(
      (e) =>
        e.name !== 'pg_stat_statements' &&
        installed.has(e.name) &&
        installed.get(e.name) !== e.schema
    );
    if (moved.length) {
      throw new BadRequestException(
        `These extensions are in a different schema on the target: ${quote(
          moved.map((e) => `${e.name} (source ${e.schema}, target ${installed.get(e.name)})`)
        )}. Uninstall them from the target, then copy again. ${NOTHING_CHANGED}`
      );
    }
  }

  private async launch(job: CopyJob, input: LaunchInput) {
    const { place, source, target } = input;
    const extensions = source.info.extensions;
    if (extensions.length) {
      const out = await this.k8sCnpg.runPsqlInCnpg(
        place.namespace,
        place.clusterName,
        target.database,
        extensionInstallSql(extensions, target.user)
      );
      if (!out.success) {
        const reason = out.stderr.split('\n').find((l) => l.includes('ERROR')) ?? out.stderr;
        throw new Error(`installing extensions failed: ${reason.slice(0, 500)}`);
      }
    }
    const port = await this.cluster(place.namespace);
    if (job.sourceNamespace && source.clusterName) {
      await this.network.upsertDatabaseSourcePolicy(
        copySourcePolicy({
          name: job.job,
          sourceNamespace: job.sourceNamespace,
          sourceCluster: source.clusterName,
          targetNamespace: place.namespace
        })
      );
    }
    const pod = await port.createPod(
      place.namespace,
      copyPod({
        name: job.job,
        namespace: place.namespace,
        image: input.image,
        runtimeClassName: await this.clusters.settingFor(place.namespace, 'tenantRuntimeClass')
      })
    );
    const uid = pod.metadata?.uid;
    if (!uid) throw new Error('the copy pod has no uid');
    await port.createSecret(
      place.namespace,
      copySecret({
        name: job.job,
        namespace: place.namespace,
        owner: { name: job.job, uid },
        source: source.connection,
        target,
        excluded: input.excluded,
        extensionSchemas: extensions.map((e) => e.schema),
        replace: job.replace,
        verify: job.verifyCounts
      })
    );
  }

  async advance(op: DatabaseOperation): Promise<void> {
    const job = op.request as unknown as CopyJob;
    const { namespace } = op.source as unknown as OperationSource;
    const now = Date.now();
    if (op.phase === 'queued') {
      if (now - op.createdAt.getTime() > START_GRACE_MS) {
        await this.operations.fail(
          op,
          op.kind === 'reset'
            ? 'The reset was interrupted. Check the database before you use it.'
            : `The copy was interrupted. ${NOTHING_CHANGED}`
        );
      }
      return;
    }
    const port = await this.cluster(namespace);
    const pod = await port.readPod(namespace, job.job);
    if (!pod) {
      await this.operations.fail(
        op,
        'The copy pod disappeared. Check the target before you copy again.'
      );
      return;
    }
    const phase = pod.status?.phase;
    if (phase === 'Succeeded' || phase === 'Failed') {
      await this.finish(op, job, pod, await port.readLog(namespace, job.job));
      return;
    }
    if (op.deadlineAt && op.deadlineAt.getTime() < now) {
      await this.operations.fail(op, `The copy didn't finish in time. ${NOTHING_CHANGED}`);
      return;
    }
    if (phase !== 'Running') {
      if (now - (op.startedAt ?? op.createdAt).getTime() > START_GRACE_MS) {
        const waiting = pod.status?.containerStatuses?.[0]?.state?.waiting;
        const blocked = pod.status?.conditions?.find((c) => c.status === 'False' && c.message);
        const reason = waiting?.message || waiting?.reason || blocked?.message || 'no reason given';
        await this.operations.fail(op, `The copy pod never started: ${reason}. ${NOTHING_CHANGED}`);
      }
      return;
    }
    const log = parseCopyLog(await port.readLog(namespace, job.job));
    const next = log.committed ? 'verifying' : 'copying';
    const progress = (op.result as { progress?: string } | null)?.progress;
    if (next !== op.phase || (log.phase && log.phase !== progress)) {
      await this.prisma.databaseOperation.update({
        where: { id: op.id },
        data: { phase: next, attempts: 0, error: null, result: { progress: log.phase } }
      });
    }
  }

  private async finish(op: DatabaseOperation, job: CopyJob, pod: k8s.V1Pod, text: string) {
    const log = parseCopyLog(text);
    if (!log.done) {
      const killed = pod.status?.containerStatuses?.[0]?.state?.terminated?.reason;
      const reason =
        log.error ??
        (pod.status?.reason === 'DeadlineExceeded'
          ? "it didn't finish in time"
          : killed === 'OOMKilled'
            ? 'it ran out of memory'
            : 'it stopped unexpectedly');
      const hint = /lock timeout/.test(reason)
        ? ' Stop the apps that use the target and copy again.'
        : '';
      await this.operations.fail(
        op,
        log.committed
          ? `The data was copied, but the row counts couldn't be compared: ${reason}`
          : `The copy failed: ${reason}. ${NOTHING_CHANGED}${hint}`
      );
      return;
    }
    const passed = log.drift.length === 0;
    const summary = driftSummary(log.drift);
    await this.cleanUp(op);
    await this.prisma.databaseOperation.update({
      where: { id: op.id },
      data: {
        phase: 'done',
        status: passed ? 'succeeded' : 'failed',
        error: passed
          ? null
          : `The data was copied, but row counts differ in ${summary}. Writes to the source during the copy cause this.`,
        finishedAt: new Date(),
        result: {
          checkpointId: job.checkpointId,
          skippedEventTriggers: job.skippedEventTriggers,
          ...(job.verifyCounts && {
            verdict: {
              passed,
              tablesChecked: (log.matched ?? 0) + log.drift.length,
              rowDrift: log.drift,
              reasons: passed ? [] : [`row counts differ in ${summary}`]
            }
          })
        } as unknown as Prisma.InputJsonValue
      }
    });
  }

  async committed(op: DatabaseOperation): Promise<boolean> {
    if (op.phase === 'queued') return false;
    const job = op.request as unknown as CopyJob;
    const { namespace } = op.source as unknown as OperationSource;
    const port = await this.cluster(namespace);
    const pod = await port.readPod(namespace, job.job);
    if (!pod || pod.status?.phase === 'Pending') return false;
    return parseCopyLog(await port.readLog(namespace, job.job)).committed;
  }

  async cleanUp(op: DatabaseOperation): Promise<void> {
    const job = op.request as unknown as CopyJob;
    const { namespace } = op.source as unknown as OperationSource;
    try {
      const port = await this.cluster(namespace);
      const removals = await Promise.allSettled([
        port.deletePod(namespace, job.job),
        port.deleteSecret(namespace, job.job),
        ...(job.sourceNamespace
          ? [this.network.deleteDatabaseSourcePolicy(job.sourceNamespace, job.job)]
          : [])
      ]);
      for (const r of removals) {
        if (r.status === 'rejected') {
          this.logger.warn(`cleanup of copy ${op.id} failed: ${k8sErrorMessage(r.reason)}`);
        }
      }
    } catch (e) {
      this.logger.warn(`cleanup of copy ${op.id} failed: ${k8sErrorMessage(e)}`);
    }
  }

  private async activeJobs(): Promise<Set<string>> {
    const ops = await this.prisma.databaseOperation.findMany({
      where: { kind: 'copy', status: { in: ACTIVE } },
      select: { request: true }
    });
    return new Set(ops.map((o) => (o.request as unknown as CopyJob | null)?.job ?? ''));
  }

  @Interval(SWEEP_MS)
  async sweep(): Promise<number> {
    if (!this.leader.isLeader() || this.sweeping) return 0;
    this.sweeping = true;
    let removed = 0;
    try {
      for (const { clusterId, port } of this.sweepTargets()) {
        try {
          const pods = await port.listPods();
          const policies = await port.listPolicies();
          if (!pods.length && !policies.length) continue;
          const active = await this.activeJobs();
          const stale = async (object: k8s.V1Pod | k8s.V1NetworkPolicy) => {
            const { name, namespace, creationTimestamp, labels } = object.metadata ?? {};
            if (!name || !namespace || labels?.[COPY_LABEL] !== name || active.has(name)) {
              return null;
            }
            if (Date.now() - new Date(creationTimestamp ?? 0).getTime() < START_GRACE_MS) {
              return null;
            }
            return (await this.clusters.clusterOf(namespace)) === clusterId
              ? { name, namespace }
              : null;
          };
          for (const pod of pods) {
            const at = await stale(pod);
            if (!at) continue;
            await port.deletePod(at.namespace, at.name);
            removed += 1;
          }
          for (const policy of policies) {
            const at = await stale(policy);
            if (!at) continue;
            await this.network.deleteDatabaseSourcePolicy(at.namespace, at.name);
            removed += 1;
          }
        } catch (e) {
          this.logger.warn(`copy sweep on cluster ${clusterId} failed: ${k8sErrorMessage(e)}`);
        }
      }
    } finally {
      this.sweeping = false;
    }
    return removed;
  }

  async reset(databaseId: string, clerkId: string, userData?: any) {
    const { user, database } = await this.authorize(databaseId, clerkId, userData);
    const place = await this.dedicated(database, 'target');
    this.assertErasable(database);
    const op = await this.operations.enqueue({
      kind: 'reset',
      databaseId: database.id,
      source: { ...(await this.operations.sourceFromDatabase(database.id)), dbPassword: '' },
      target: { type: 'now' },
      requestedBy: user.id
    });
    this.detach(this.wipe(op, database, place, user));
    return op;
  }

  private async wipe(
    op: DatabaseOperation,
    database: any,
    place: { namespace: string; clusterName: string },
    user: { id: string; email: string }
  ): Promise<void> {
    try {
      const checkpointId = await this.checkpointBefore(database.id, 'a reset', user.id);
      const out = await this.k8sCnpg.runPsqlInCnpg(
        place.namespace,
        place.clusterName,
        database.dbName,
        resetSql(database.dbUser)
      );
      if (!out.success) {
        const reason = out.stderr.split('\n').find((l) => l.includes('ERROR')) ?? out.stderr;
        throw new Error(
          /lock timeout/.test(reason)
            ? `Something is still using ${database.name}. Stop the apps that use it and try again.`
            : reason.slice(0, 500)
        );
      }
      await this.prisma.databaseOperation.update({
        where: { id: op.id },
        data: {
          phase: 'done',
          status: 'succeeded',
          startedAt: op.createdAt,
          finishedAt: new Date(),
          result: { checkpointId }
        }
      });
      this.log('database.reset', user, database, { operationId: op.id, checkpointId });
    } catch (e) {
      await this.operations.fail(op, `The reset failed: ${k8sErrorMessage(e)}`);
    }
  }

  private async checkpointBefore(databaseId: string, reason: string, userId: string) {
    const checkpoint = await this.checkpoints.before(databaseId, reason, userId);
    if (checkpoint && checkpoint.status !== 'failed') return checkpoint.id;
    if (await this.checkpoints.backupRouteFor(databaseId)) {
      throw new Error(
        "Orchard couldn't take a checkpoint first, so nothing was deleted. Check that the database's backups work, then try again"
      );
    }
    return null;
  }

  private describe(source: CopyJob['source']): string {
    return 'databaseId' in source ? source.databaseId : `${source.host}/${source.database}`;
  }

  private log(
    action: string,
    user: { id: string; email: string },
    database: any,
    metadata: Record<string, string | boolean | null>
  ) {
    void this.audit.log({
      action,
      actorUserId: user.id,
      actorEmail: user.email,
      organizationId: database.project.organizationId,
      projectId: database.project.id,
      targetType: 'database',
      targetId: database.id,
      targetLabel: database.name,
      metadata
    });
  }
}
