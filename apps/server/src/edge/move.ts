import type { EdgeMovePhase, EdgeProvider } from './edge.types';
import { normalizeHost, type ProbeResult } from './detect';
import { behindCloudflare, pointsAtVercel, probeMatches, type DomainFacts } from './policy';

export const PROXIED_TTL_S = 300;
export const UNKNOWN_TTL_S = 3_600;
export const DRAIN_MARGIN_S = 300;

export const PROVIDER_LABEL: Record<EdgeProvider, string> = {
  direct: 'Orchard',
  cloudflare: 'Cloudflare',
  vercel: 'Vercel'
};

export function challengeIssue(name: string): string {
  return `${name} is challenging visitors, which blocks apps and scripts. Turn off bot protection in ${name}.`;
}

export const MOVE_ISSUES = {
  cloudflareCertFailed: "Couldn't get a Cloudflare certificate ahead of time.",
  vercelCertFailed: "Couldn't get a Vercel certificate ahead of time.",
  noAddress: "Couldn't find an address to test.",
  noOrigin: "Couldn't find Orchard's address to test.",
  cloudflareChallenge: challengeIssue('Cloudflare'),
  vercelChallenge: challengeIssue('Vercel'),
  proxyOn: 'Turn off the Cloudflare proxy on this record.',
  proxyOff: 'Turn on the Cloudflare proxy on this record.'
} as const;

export function dnsAt(target: EdgeProvider, facts: DomainFacts): boolean {
  if (target === 'direct') return facts.path === 'direct';
  if (target === 'cloudflare') return facts.path === 'cloudflare' && facts.origin === 'orchard';
  return pointsAtVercel(facts) && !behindCloudflare(facts);
}

export function needsMove(to: EdgeProvider, facts: DomainFacts): boolean {
  if (dnsAt(to, facts)) return false;
  if (to !== 'direct') return true;
  return facts.path === 'unknown' || behindCloudflare(facts) || pointsAtVercel(facts);
}

export function recordTtl(record: { proxied: boolean; ttl?: number } | null): number | null {
  if (!record) return null;
  if (record.proxied || !record.ttl || record.ttl === 1) return PROXIED_TTL_S;
  return record.ttl;
}

export function drainMs(ttl: number | null): number {
  if (ttl === 0) return 0;
  return ((ttl ?? UNKNOWN_TTL_S) + DRAIN_MARGIN_S) * 1000;
}

export function sharesZoneCert(host: string, zoneName: string): boolean {
  const name = normalizeHost(host);
  const zone = normalizeHost(zoneName);
  if (name === zone) return true;
  return name.endsWith(`.${zone}`) && !name.slice(0, -zone.length - 1).includes('.');
}

export function certified(probe: ProbeResult): boolean {
  return Boolean(probe.status && probe.authorized);
}

export function testIssue(to: EdgeProvider, probe: ProbeResult): string | null {
  const name = PROVIDER_LABEL[to];
  if (!certified(probe)) return `Waiting for ${name}'s certificate.`;
  if (probe.challenged) return challengeIssue(name);
  const reached = to === 'direct' ? probe.via === 'direct' : probeMatches(to, probe.via);
  if (reached) return null;
  return to === 'direct'
    ? "Orchard isn't answering this domain directly yet."
    : `Requests through ${name} aren't reaching the app yet.`;
}

export function readyIssue(to: EdgeProvider, facts: DomainFacts): string | null {
  if (to === 'vercel' && behindCloudflare(facts) && facts.origin === 'vercel') {
    return MOVE_ISSUES.proxyOn;
  }
  if (to === 'cloudflare' && facts.kind === 'zone' && facts.path === 'direct') {
    return MOVE_ISSUES.proxyOff;
  }
  return null;
}

export interface MoveInput {
  phase: EdgeMovePhase;
  to: EdgeProvider;
  applied: boolean;
  definitive: boolean;
  facts: DomainFacts;
  tested: boolean;
  ttl: number | null;
  drainUntil: Date | null;
  probeOk: boolean;
  challenged?: boolean;
  now: Date;
}

export type MoveStep =
  | { kind: 'ready' }
  | { kind: 'drain'; until: Date }
  | { kind: 'undrain' }
  | { kind: 'done' }
  | null;

export function nextMoveStep(input: MoveInput): MoveStep {
  const arrived = dnsAt(input.to, input.facts);
  if (input.phase === 'draining') {
    if (input.definitive && !arrived) return { kind: 'undrain' };
    if (!input.definitive || !input.applied) return null;
    if (input.drainUntil && input.drainUntil > input.now) return null;
    return input.to === 'direct' || input.probeOk || input.challenged ? { kind: 'done' } : null;
  }
  if (input.definitive && arrived) {
    return { kind: 'drain', until: new Date(input.now.getTime() + drainMs(input.ttl)) };
  }
  if (input.phase === 'preparing' && input.applied && input.tested) return { kind: 'ready' };
  return null;
}
