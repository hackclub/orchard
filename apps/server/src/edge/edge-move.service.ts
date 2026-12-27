import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { Prisma, type EdgeHostname } from '@prisma/client';
import { isCloudflareAddress } from '../auth/client-ip';
import { AuditService } from '../audit/audit.service';
import { LeaderElectionService } from '../events/leader-election.service';
import { PrismaService } from '../prisma/prisma.service';
import { CloudflareEdge, type CustomHostname } from './cloudflare-edge';
import { EDGE_PROBE_PATH, isProbeableAddress, lookupHost, normalizeHost } from './detect';
import { EdgeEvents } from './edge-events';
import { EdgeProbeService } from './edge-probe.service';
import { EdgeService, type MoveTargets } from './edge.service';
import { EdgeSyncService } from './edge-sync.service';
import type { EdgeMovePhase, EdgeProvider } from './edge.types';
import {
  certified,
  challengeIssue,
  MOVE_ISSUES,
  nextMoveStep,
  PROVIDER_LABEL,
  readyIssue,
  recordTtl,
  sharesZoneCert,
  testIssue,
  type MoveStep
} from './move';
import { probeMatches, type DomainFacts } from './policy';
import { EdgeVercelClient, VercelApiError } from './vercel.client';

export const EDGE_MOVE_INTERVAL_MS = 15_000;
const FRESH_MOVE_MS = 60 * 60_000;
const IDLE_MOVE_CHECK_MS = 2 * 60_000;
const CERT_RETRY_MS = 60_000;
const CERT_BACKOFF_MS = 20 * 60_000;
const CERT_CLEANUP_MS = 10 * 60_000;
const GATE_SETTLE_MS = 30_000;
const WAITING_FOR_TXT = 'Waiting for the TXT record to show up in DNS.';

const INGRESS = {
  select: {
    host: true,
    projectId: true,
    deploymentId: true,
    service: { select: { deploymentId: true } },
    project: { select: { organizationId: true } }
  }
} satisfies Prisma.IngressDefaultArgs;

type MoveRow = Prisma.EdgeHostnameGetPayload<{ include: { ingress: typeof INGRESS } }>;

interface TxtRecord {
  type: 'TXT';
  name: string;
  value: string;
}

interface Prepared {
  issue: string | null;
  records?: TxtRecord[];
  certId?: string;
}

export function moveDue(
  row: Pick<EdgeHostname, 'moveStartedAt' | 'checkedAt' | 'movePhase'>,
  now: Date
): boolean {
  if (row.movePhase === 'draining' || !row.moveStartedAt || !row.checkedAt) return true;
  if (now.getTime() - row.moveStartedAt.getTime() < FRESH_MOVE_MS) return true;
  return now.getTime() - row.checkedAt.getTime() >= IDLE_MOVE_CHECK_MS;
}

export function hostnameRecords(custom: CustomHostname): TxtRecord[] {
  const out: TxtRecord[] = [];
  const owner = custom.ownership_verification;
  if (custom.status !== 'active' && owner?.name && owner.value) {
    out.push({ type: 'TXT', name: normalizeHost(owner.name), value: owner.value });
  }
  if (custom.ssl?.status !== 'active') {
    for (const r of custom.ssl?.validation_records ?? []) {
      if (r.txt_name && r.txt_value) {
        out.push({ type: 'TXT', name: normalizeHost(r.txt_name), value: r.txt_value });
      }
    }
  }
  return out;
}

function storedRecords(row: EdgeHostname): TxtRecord[] {
  return Array.isArray(row.moveRecords) ? (row.moveRecords as unknown as TxtRecord[]) : [];
}

function rowFacts(row: EdgeHostname): DomainFacts {
  return {
    path: row.detectedPath ?? 'unknown',
    origin: row.detectedOrigin ?? 'unknown',
    seenCloudflare: row.seenCloudflare,
    seenVercel: row.seenVercel,
    kind: row.kind,
    checked: Boolean(row.checkedAt)
  };
}

@Injectable()
export class EdgeMoveService {
  private readonly logger = new Logger(EdgeMoveService.name);

  private running = false;

  private readonly certNext = new Map<string, number>();

  private readonly cleanupTried = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly leader: LeaderElectionService,
    private readonly edge: EdgeService,
    private readonly sync: EdgeSyncService,
    private readonly probes: EdgeProbeService,
    private readonly cf: CloudflareEdge,
    private readonly vercel: EdgeVercelClient,
    private readonly events: EdgeEvents,
    private readonly audit: AuditService
  ) {}

  @Interval(EDGE_MOVE_INTERVAL_MS)
  async tick(): Promise<void> {
    if (!this.leader.isLeader() || this.running) return;
    this.running = true;
    try {
      await this.run();
    } catch (e) {
      this.logger.warn(`edge switches failed: ${(e as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  async run(): Promise<void> {
    const now = new Date();
    const moving = (
      await this.prisma.edgeHostname.findMany({
        where: { moveFrom: { not: null } },
        select: { id: true, ingressId: true, moveStartedAt: true, checkedAt: true, movePhase: true }
      })
    ).filter((r) => moveDue(r, now));
    if (moving.length > 0) {
      const targets = await this.edge.moveTargets();
      if (targets) {
        await this.edge.recheck(
          moving.map((r) => r.ingressId),
          { autoProtect: false }
        );
        for (const { id } of moving) {
          try {
            await this.advance(id, targets);
          } catch (e) {
            this.logger.warn(`edge switch ${id} failed: ${(e as Error).message}`);
          }
        }
      }
    }
    await this.cleanCerts();
  }

  private load(id: string): Promise<MoveRow | null> {
    return this.prisma.edgeHostname.findUnique({ where: { id }, include: { ingress: INGRESS } });
  }

  private async advance(id: string, targets: MoveTargets): Promise<void> {
    let row = await this.load(id);
    if (!row?.moveFrom || !row.movePhase) return;
    if (normalizeHost(row.host) !== normalizeHost(row.ingress.host)) return;
    const facts = rowFacts(row);
    const applied = row.provider === 'direct' || row.appliedProvider === row.provider;
    const drained = !row.moveDrainUntil || row.moveDrainUntil <= new Date();
    if (row.movePhase === 'draining' && drained && row.provider !== 'direct') {
      await this.probes.runFor([row.ingressId]);
      row = await this.load(id);
      if (!row?.moveFrom || !row.movePhase) return;
    }

    let ttl = row.moveTtl;
    if (ttl === null && row.kind === 'zone' && row.movePhase === 'preparing') {
      const record = await this.cf.zoneRecord(row.host, targets.zoneName).catch(() => null);
      ttl = recordTtl(record);
    }

    let prepared: Prepared = { issue: null };
    if (row.movePhase === 'preparing') {
      prepared = await this.prepare(row, applied, targets);
    } else if (row.movePhase === 'ready') {
      prepared = { issue: readyIssue(row.provider, facts) };
    } else if (drained && row.provider !== 'direct' && !row.probeOk) {
      prepared = { issue: row.probeError };
    }

    const step = nextMoveStep({
      phase: row.movePhase,
      to: row.provider,
      applied,
      definitive: row.status === 'checked',
      facts,
      tested: applied && prepared.issue === null,
      ttl,
      drainUntil: row.moveDrainUntil,
      probeOk: Boolean(row.probeOk) && probeMatches(row.provider, row.probeVia),
      challenged:
        row.moveLock === 'off' && row.probeError === challengeIssue(PROVIDER_LABEL[row.provider]),
      now: new Date()
    });
    await this.save(row, row.moveFrom, row.movePhase, step, ttl, prepared);
  }

  private async save(
    row: MoveRow,
    from: EdgeProvider,
    phase: EdgeMovePhase,
    step: MoveStep,
    ttl: number | null,
    prepared: Prepared
  ): Promise<void> {
    const finalLock = row.provider === 'direct' ? 'off' : row.moveLock;
    const data: Prisma.EdgeHostnameUncheckedUpdateManyInput = {
      moveTtl: ttl,
      moveIssue: step ? null : prepared.issue
    };
    if (prepared.records) data.moveRecords = prepared.records as unknown as Prisma.InputJsonValue;
    if (prepared.certId) data.moveCertId = prepared.certId;
    if (step?.kind === 'ready' || step?.kind === 'undrain') {
      data.movePhase = 'ready';
      data.moveDrainUntil = null;
    } else if (step?.kind === 'drain') {
      data.movePhase = 'draining';
      data.moveDrainUntil = step.until;
    } else if (step?.kind === 'done') {
      Object.assign(data, {
        moveFrom: null,
        movePhase: null,
        moveLock: 'off',
        moveStartedAt: null,
        moveTtl: null,
        moveDrainUntil: null,
        moveRecords: Prisma.JsonNull,
        lockMode: finalLock
      });
      if (row.provider !== 'vercel') {
        data.vercelRecords = Prisma.JsonNull;
        data.vercelDomainOk = null;
      }
    }
    const written = await this.prisma.edgeHostname.updateMany({
      where: { id: row.id, provider: row.provider, moveFrom: from, movePhase: phase },
      data
    });
    if (written.count === 0) {
      if (prepared.certId) await this.cf.deleteCertPack(prepared.certId);
      return;
    }

    const changed =
      step !== null ||
      prepared.issue !== row.moveIssue ||
      (prepared.records !== undefined &&
        JSON.stringify(prepared.records) !== JSON.stringify(storedRecords(row)));
    if (changed) this.events.emitEdge([row.ingress]);
    if (!step) return;
    this.logger.log(`edge switch ${row.host} ${from} to ${row.provider}: ${step.kind}`);
    if (step.kind !== 'done') return;
    void this.audit.log({
      action: 'edge.domain_switched',
      organizationId: row.ingress.project.organizationId,
      projectId: row.ingress.projectId,
      deploymentId: row.ingress.deploymentId ?? row.ingress.service?.deploymentId ?? null,
      targetType: 'ingress',
      targetId: row.ingressId,
      targetLabel: row.ingress.host,
      metadata: { from, to: row.provider, lock: finalLock }
    });
    await this.sync.kick();
  }

  private async prepare(row: MoveRow, applied: boolean, targets: MoveTargets): Promise<Prepared> {
    const out: Prepared = { issue: null };
    const hold = await this.holdCloudflareCert(row, targets.zoneName);
    if (hold.certId) out.certId = hold.certId;

    if (row.provider === 'cloudflare' && row.kind === 'saas') {
      const custom = row.customHostnameId
        ? await this.cf.customHostname(row.customHostnameId)
        : await this.cf.findCustomHostname(row.host);
      if (custom) out.records = hostnameRecords(custom);
    }
    if (!applied) return out;

    const { issue: failed, trusted } = await this.test(row, targets);
    if (failed === null) return { ...out, issue: hold.issue, records: [] };
    if (row.provider !== 'vercel') return { ...out, issue: hold.issue ?? failed };
    if (trusted) return { ...out, issue: hold.issue ?? failed, records: [] };
    const cert = await this.vercelCert(row, targets);
    return {
      ...out,
      issue: cert.issue === WAITING_FOR_TXT ? cert.issue : (hold.issue ?? cert.issue ?? failed),
      records: cert.records ?? out.records
    };
  }

  private async holdCloudflareCert(row: MoveRow, zoneName: string | null): Promise<Prepared> {
    const viaCloudflare = row.provider === 'cloudflare' || row.detectedPath === 'cloudflare';
    if (row.kind !== 'zone' || !zoneName || !viaCloudflare) return { issue: null };
    if (sharesZoneCert(row.host, zoneName)) return { issue: null };
    try {
      if (row.moveCertId) {
        const pack = await this.cf.certPack(row.moveCertId);
        if (pack.status === 'active') return { issue: null };
        return { issue: `Waiting for ${PROVIDER_LABEL.cloudflare}'s certificate.` };
      }
      if (!this.retry(`cloudflare:${row.id}`)) {
        return { issue: MOVE_ISSUES.cloudflareCertFailed };
      }
      const pack = await this.cf.orderCertPack(row.host, zoneName);
      return {
        issue: `Waiting for ${PROVIDER_LABEL.cloudflare}'s certificate.`,
        certId: pack.id
      };
    } catch (e) {
      if (!row.moveCertId) this.backOff(`cloudflare:${row.id}`);
      this.logger.warn(`edge certificate for ${row.host} failed: ${(e as Error).message}`);
      return { issue: MOVE_ISSUES.cloudflareCertFailed };
    }
  }

  private async vercelCert(row: MoveRow, targets: MoveTargets): Promise<Prepared> {
    const waiting = `Waiting for ${PROVIDER_LABEL.vercel}'s certificate.`;
    const stored = storedRecords(row);
    const key = `vercel:${row.id}`;
    if (!this.retry(key)) {
      const known = [waiting, WAITING_FOR_TXT, MOVE_ISSUES.vercelCertFailed] as string[];
      return { issue: known.includes(row.moveIssue ?? '') ? row.moveIssue : null };
    }
    try {
      if (stored.length === 0) {
        const order = await this.vercel.startCertOrder(normalizeHost(row.host));
        const records = (order.challengesToResolve ?? [])
          .filter((c) => c.status === 'pending')
          .map((c): TxtRecord => ({
            type: 'TXT',
            name: `_acme-challenge.${normalizeHost(c.domain)}`,
            value: c.value
          }));
        if (records.length > 0) return { issue: WAITING_FOR_TXT, records };
      } else {
        const seen = await Promise.all(stored.map((r) => this.hasTxt(r, targets)));
        if (seen.includes(false)) return { issue: WAITING_FOR_TXT };
      }
      this.backOff(key);
      await this.vercel.finishCertOrder(normalizeHost(row.host));
      return { issue: waiting, records: [] };
    } catch (e) {
      this.logger.warn(`vercel certificate for ${row.host} failed: ${(e as Error).message}`);
      this.backOff(key);
      if (e instanceof VercelApiError && e.code === 'cert_order_not_found') {
        return { issue: waiting, records: [] };
      }
      return { issue: MOVE_ISSUES.vercelCertFailed };
    }
  }

  private async hasTxt(record: TxtRecord, targets: MoveTargets): Promise<boolean> {
    if (!targets.dns.resolveTxt) return true;
    try {
      const found = await targets.dns.resolveTxt(record.name);
      return found.some((parts) => parts.join('') === record.value);
    } catch {
      return false;
    }
  }

  private retry(id: string): boolean {
    const now = Date.now();
    if (now < (this.certNext.get(id) ?? 0)) return false;
    this.certNext.set(id, now + CERT_RETRY_MS);
    return true;
  }

  private backOff(id: string): void {
    this.certNext.set(id, Date.now() + CERT_BACKOFF_MS);
  }

  private async testAddress(row: MoveRow, targets: MoveTargets): Promise<string | null> {
    if (row.provider === 'direct') return targets.origin.addresses.find(isProbeableAddress) ?? null;
    if (row.provider === 'cloudflare') {
      for (const name of [targets.edgeTarget, targets.zoneName]) {
        if (!name) continue;
        const { addresses } = await lookupHost(name, targets.dns);
        const hit = addresses.find((a) => isCloudflareAddress(a) && isProbeableAddress(a));
        if (hit) return hit;
      }
      return null;
    }
    const records = Array.isArray(row.vercelRecords)
      ? (row.vercelRecords as unknown as { type: string; value: string }[])
      : [];
    const record = records.find((r) => r.type !== 'TXT');
    if (!record) return null;
    const { addresses } = await lookupHost(record.value, targets.dns);
    return addresses.find(isProbeableAddress) ?? null;
  }

  private async vercelRouted(host: string): Promise<boolean> {
    const state = await this.prisma.edgeState.findUnique({ where: { id: 'edge' } });
    const hosts = (state?.gateData as Record<string, string> | null)?.['vercel-hosts'] ?? '';
    if (!hosts.split('\n').includes(normalizeHost(host)) || !state?.gateAppliedAt) return false;
    return Date.now() - state.gateAppliedAt.getTime() >= GATE_SETTLE_MS;
  }

  private async test(
    row: MoveRow,
    targets: MoveTargets
  ): Promise<{ issue: string | null; trusted: boolean }> {
    if (!targets.probe) return { issue: MOVE_ISSUES.noAddress, trusted: false };
    const address = await this.testAddress(row, targets);
    if (!address) {
      const issue = row.provider === 'direct' ? MOVE_ISSUES.noOrigin : MOVE_ISSUES.noAddress;
      return { issue, trusted: false };
    }
    const probe = await targets.probe(normalizeHost(row.host), address, EDGE_PROBE_PATH);
    const issue = testIssue(row.provider, probe);
    if (issue === null && row.provider === 'vercel' && !(await this.vercelRouted(row.host))) {
      return { issue: 'Waiting for Orchard to accept traffic from Vercel.', trusted: true };
    }
    return { issue, trusted: certified(probe) };
  }

  private async cleanCerts(): Promise<void> {
    const rows = await this.prisma.edgeHostname.findMany({
      where: { moveFrom: null, moveCertId: { not: null } },
      select: { id: true, host: true, provider: true, detectedPath: true, moveCertId: true }
    });
    for (const row of rows) {
      const id = row.moveCertId as string;
      const now = Date.now();
      if (now - (this.cleanupTried.get(id) ?? 0) < CERT_CLEANUP_MS) continue;
      this.cleanupTried.set(id, now);
      try {
        const live = row.provider === 'cloudflare' || row.detectedPath === 'cloudflare';
        if (live && !(await this.cf.hasOtherCert(row.host, id))) continue;
        await this.cf.deleteCertPack(id);
        await this.prisma.edgeHostname.updateMany({
          where: { id: row.id, moveCertId: id },
          data: { moveCertId: null }
        });
        this.cleanupTried.delete(id);
      } catch (e) {
        this.logger.warn(`edge certificate ${id} not deleted yet: ${(e as Error).message}`);
      }
    }
  }
}
