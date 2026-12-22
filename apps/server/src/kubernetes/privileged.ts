import type * as k8s from '@kubernetes/client-node';
import { hardenedSecurityContext } from './trusted-images';

export const PRIVILEGED_NAMESPACE_LABEL = 'orchard.my/privileged';

const ENFORCE_LABEL = 'pod-security.kubernetes.io/enforce';

export const privilegedAllowed = (env: NodeJS.ProcessEnv = process.env): boolean =>
  env.TENANT_ALLOW_PRIVILEGED?.trim().toLowerCase() === 'true';

export const appSecurityContext = (privileged: boolean): k8s.V1SecurityContext =>
  privileged ? { privileged: true } : hardenedSecurityContext();

export const appSecurityContextPatch = (privileged: boolean) =>
  privileged
    ? {
        privileged: true,
        allowPrivilegeEscalation: null,
        capabilities: null,
        seccompProfile: null
      }
    : { ...hardenedSecurityContext(), privileged: null };

export function privilegedNamespaceLabels(
  current: Record<string, string> | undefined,
  wanted: boolean
): Record<string, string | null> | null {
  const marked = current?.[PRIVILEGED_NAMESPACE_LABEL] === 'true';
  if (wanted) {
    return marked && current?.[ENFORCE_LABEL] === 'privileged'
      ? null
      : { [PRIVILEGED_NAMESPACE_LABEL]: 'true', [ENFORCE_LABEL]: 'privileged' };
  }
  return marked ? { [PRIVILEGED_NAMESPACE_LABEL]: null, [ENFORCE_LABEL]: 'baseline' } : null;
}
