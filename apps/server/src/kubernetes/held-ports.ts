import type * as k8s from '@kubernetes/client-node';
import { canonicalIp, loadBalancerIps } from './public-ip-policy';
import { publicPortProtocol } from './port-utils';

export function portsHeldOnIp(
  services: readonly k8s.V1Service[],
  ip: string,
  protocol?: string
): number[] {
  const target = canonicalIp(ip) ?? ip.trim();
  const wanted = protocol ? publicPortProtocol(protocol) : null;
  const sameProtocol = (p: string | undefined) => !wanted || publicPortProtocol(p) === wanted;
  const held = new Set<number>();
  const hold = (n: unknown) => {
    if (typeof n === 'number' && Number.isInteger(n) && n > 0) held.add(n);
  };
  for (const svc of services) {
    const spec = svc.spec;
    if (!spec) continue;
    const onIp = spec.type === 'LoadBalancer' && loadBalancerIps(svc).includes(target);
    for (const p of spec.ports ?? []) {
      if (!sameProtocol(p.protocol)) continue;
      if (onIp) hold(p.port);
      hold(p.nodePort);
    }
    if (sameProtocol('TCP')) hold(spec.healthCheckNodePort);
  }
  return [...held];
}

export function publicTrafficPolicy(
  preserveClientIp: boolean
): Pick<k8s.V1ServiceSpec, 'externalTrafficPolicy' | 'allocateLoadBalancerNodePorts'> {
  if (preserveClientIp) return { externalTrafficPolicy: 'Local' };
  return { externalTrafficPolicy: 'Cluster', allocateLoadBalancerNodePorts: false };
}
