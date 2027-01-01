import { BadRequestException } from '@nestjs/common';

export interface NewAppDefaults {
  newAppCpuMilli: number | null;
  newAppMemoryBytes: number | bigint | null;
}

interface RequestedSize {
  cpuRequestMilli?: number | null;
  memoryRequestBytes?: number | null;
  composeStackId?: string;
}

const MAX_INT32 = 2_147_483_647;

export function newAppResources(data: RequestedSize, org: NewAppDefaults) {
  const cpuRequestMilli = data.cpuRequestMilli ?? null;
  const memoryRequestBytes = data.memoryRequestBytes ?? null;
  const unlimited = cpuRequestMilli === 0 && !memoryRequestBytes;
  if (data.composeStackId || unlimited) return { cpuRequestMilli, memoryRequestBytes };
  return {
    cpuRequestMilli: cpuRequestMilli ?? org.newAppCpuMilli ?? null,
    memoryRequestBytes:
      memoryRequestBytes ?? (org.newAppMemoryBytes != null ? Number(org.newAppMemoryBytes) : null)
  };
}

export function newAppDefault(
  label: 'CPU' | 'memory',
  value: unknown,
  cap: number | bigint | null | undefined
): number | null {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new BadRequestException(
      `The default ${label} for new apps must be a whole number above 0, or null to clear it`
    );
  }
  if (label === 'CPU' && value > MAX_INT32) {
    throw new BadRequestException('The default CPU for new apps is too large');
  }
  if (cap && value > Number(cap)) {
    throw new BadRequestException(
      `The default ${label} for new apps can't be more than the organization's ${label} limit`
    );
  }
  return value;
}
