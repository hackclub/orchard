import { BadRequestException } from '@nestjs/common';

export const STORAGE_CLASS_PATTERN =
  /^(?=.{1,253}$)[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;

export function parseStorageClasses(raw: string | null | undefined): string[] {
  const names = String(raw ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => STORAGE_CLASS_PATTERN.test(name));
  return [...new Set(names)];
}

export function requestedStorageClass(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new BadRequestException('storageClass must be a string');
  return value.trim() || null;
}

export function assertStorageClassOffered(
  storageClass: string,
  offered: readonly string[],
  defaultClass: string | null | undefined
): void {
  if (offered.includes(storageClass) || storageClass === defaultClass) return;
  throw new BadRequestException(
    offered.length > 0
      ? `Storage class "${storageClass}" isn't available here. Pick one of: ${offered.join(', ')}`
      : `Storage class "${storageClass}" isn't available here. Leave it empty to use the default.`
  );
}
