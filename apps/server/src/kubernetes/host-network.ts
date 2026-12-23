import type * as k8s from '@kubernetes/client-node';

export const HOST_NETWORK_NAMESPACE_LABEL = 'orchard.my/host-network';

const ENFORCE_LABEL = 'pod-security.kubernetes.io/enforce';

export const hostNetworkAllowed = (env: NodeJS.ProcessEnv = process.env): boolean =>
  env.TENANT_ALLOW_HOST_NETWORK?.trim().toLowerCase() === 'true';

export const hostNetworkPodSpec = (
  hostNetwork: boolean
): Pick<k8s.V1PodSpec, 'hostNetwork' | 'dnsPolicy'> =>
  hostNetwork ? { hostNetwork: true, dnsPolicy: 'ClusterFirstWithHostNet' } : {};

export const hostNetworkPodSpecPatch = (hostNetwork: boolean, live?: k8s.V1PodSpec) => {
  if (hostNetwork) return hostNetworkPodSpec(true);
  return live?.hostNetwork ? { hostNetwork: null, dnsPolicy: 'ClusterFirst' } : {};
};

export function hostNetworkNamespaceLabels(
  current: Record<string, string> | undefined,
  wanted: boolean
): Record<string, string | null> | null {
  const marked = current?.[HOST_NETWORK_NAMESPACE_LABEL] === 'true';
  if (wanted) {
    return marked && current?.[ENFORCE_LABEL] === 'privileged'
      ? null
      : { [HOST_NETWORK_NAMESPACE_LABEL]: 'true', [ENFORCE_LABEL]: 'privileged' };
  }
  return marked ? { [HOST_NETWORK_NAMESPACE_LABEL]: null, [ENFORCE_LABEL]: 'baseline' } : null;
}
