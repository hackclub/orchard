import * as crypto from 'crypto';
import type { IncomingHttpHeaders } from 'http';

export const LEGACY_BYPASS_HEADER = 'x-orchard-protection-bypass';
export const BYPASS_HEADER = 'x-access-token';
export const BYPASS_HEADERS = [LEGACY_BYPASS_HEADER, BYPASS_HEADER, 'x-auth-token'] as const;

const SHARED_HEADERS: ReadonlySet<string> = new Set(
  BYPASS_HEADERS.filter((name) => name !== LEGACY_BYPASS_HEADER)
);

function values(raw: string | string[] | undefined): string[] {
  if (raw === undefined) return [];
  return (Array.isArray(raw) ? raw : [raw]).filter((value) => value.length > 0);
}

export function bypassCandidates(headers: IncomingHttpHeaders): string[] {
  return BYPASS_HEADERS.flatMap((name) => values(headers[name]));
}

export function isBypassSecret(value: string, secret: string | null | undefined): boolean {
  if (!secret) return false;
  const given = Buffer.from(value);
  const expected = Buffer.from(secret);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export function grantsBypass(
  candidates: string | readonly string[] | undefined,
  secret: string | null | undefined
): boolean {
  if (!secret || candidates === undefined) return false;
  const list = typeof candidates === 'string' ? [candidates] : candidates;
  let granted = false;
  for (const candidate of list) {
    if (isBypassSecret(candidate, secret)) granted = true;
  }
  return granted;
}

export function isConsumedBypassHeader(
  name: string,
  value: string,
  secret: string | null | undefined
): boolean {
  const lower = name.toLowerCase();
  if (lower === LEGACY_BYPASS_HEADER) return true;
  return SHARED_HEADERS.has(lower) && isBypassSecret(value, secret);
}
