import { Injectable } from '@nestjs/common';
import { OrganizationRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

interface CachedEntry {
  memberships: {
    organizationId: string;
    role: OrganizationRole;
    extraRoles?: { role: string }[];
  }[];
  expiresAt: number;
}

// H-5: Process-local cache. Cross-pod invalidation isn't broadcast: a role
// downgrade in pod A is honoured by pod B only after this TTL expires.
//
// Bound: 1 second is the maximum revocation latency on any pod that didn't
// observe the write. In-process invalidation (PrismaEventsBridge →
// invalidateInternalUserId) makes the same-pod window effectively zero.
//
// If you change TTL_MS, also update SUPERADMIN_TTL_MS in
// AuthorizationService: both caches must agree on the revocation budget,
// or the longer one becomes the platform's effective bound.
//
// True zero-latency revocation requires Redis/NATS pub/sub. That's a
// dependency we don't carry today; the 1s bound is the SLA, documented
// here so operators can quote it.
const TTL_MS = 1_000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class MembershipCacheService {
  private readonly cache = new Map<string, CachedEntry>();

  private readonly inflight = new Map<string, Promise<CachedEntry['memberships']>>();

  // sub (JWT subject) → internal UUID. JWT sub may be a Hack Club ID;
  // organizationMember.userId is a UUID FK so we have to resolve first.
  private readonly subToInternal = new Map<string, string>();

  constructor(private readonly prisma: PrismaService) {}

  private async resolveInternalId(sub: string): Promise<string | null> {
    if (UUID_RE.test(sub)) return sub;
    const cached = this.subToInternal.get(sub);
    if (cached) return cached;
    const user = await this.prisma.user.findFirst({
      where: { externalAuthId: sub },
      select: { id: true }
    });
    if (!user) return null;
    this.subToInternal.set(sub, user.id);
    return user.id;
  }

  /**
   * Public sub → internal user UUID resolution. Prisma conditions that
   * compare against user-id FK columns (projectMember.userId etc.) must go
   * through this: the raw JWT sub may be a Hack Club id, which silently
   * matches nothing against a UUID column.
   */
  async resolveUserId(sub: string): Promise<string | null> {
    return this.resolveInternalId(sub);
  }

  async getMemberships(sub: string): Promise<CachedEntry['memberships']> {
    const now = Date.now();
    const hit = this.cache.get(sub);
    if (hit && hit.expiresAt > now) return hit.memberships;

    const pending = this.inflight.get(sub);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const internalId = await this.resolveInternalId(sub);
        if (!internalId) {
          // Don't cache "user not found": recently-created users would
          // otherwise be locked out for the full TTL.
          return [];
        }
        const memberships = await this.prisma.organizationMember.findMany({
          where: { userId: internalId, status: 'active' },
          select: {
            organizationId: true,
            role: true,
            extraRoles: { select: { role: true } }
          }
        });
        // Only cache non-empty results. Caching empty poisoned every membership
        // check for this user for 30s whenever a transient blip (a stray
        // invalidateUser landing between request and DB read, a read-replica
        // lag, etc.) made findMany return [] for a member who is actually
        // in the org, surfacing as a 403 that "fixed itself on reload."
        if (memberships.length > 0) {
          this.cache.set(sub, { memberships, expiresAt: Date.now() + TTL_MS });
        }
        return memberships;
      } finally {
        this.inflight.delete(sub);
      }
    })();

    this.inflight.set(sub, promise);
    return promise;
  }

  async getMembershipsForOrg(userId: string, orgId: string) {
    const all = await this.getMemberships(userId);
    return all.filter((m) => m.organizationId === orgId);
  }

  invalidateUser(userId: string) {
    this.cache.delete(userId);
  }

  /**
   * Cache keys are JWT subs (which may be a Hack Club ID, not the internal UUID).
   * When a mutation knows only the internal UUID, walk the sub→internal map and
   * drop every sub that resolves to that UUID, plus the UUID itself.
   */
  invalidateInternalUserId(internalUserId: string) {
    this.cache.delete(internalUserId);
    for (const [sub, internal] of this.subToInternal) {
      if (internal === internalUserId) {
        this.cache.delete(sub);
      }
    }
  }

  private readonly revocationListeners: Array<(organizationId: string, userId: string) => void> =
    [];

  onRevoked(listener: (organizationId: string, userId: string) => void) {
    this.revocationListeners.push(listener);
  }

  revoked(organizationId: string, internalUserId: string) {
    this.invalidateInternalUserId(internalUserId);
    for (const listener of this.revocationListeners) {
      try {
        listener(organizationId, internalUserId);
      } catch {}
    }
  }

  invalidateOrg(organizationId: string) {
    for (const [userId, entry] of this.cache) {
      if (entry.memberships.some((m) => m.organizationId === organizationId)) {
        this.cache.delete(userId);
      }
    }
  }

  invalidateAll() {
    this.cache.clear();
  }
}
