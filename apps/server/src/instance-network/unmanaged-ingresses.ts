import type { PrismaService } from '../prisma/prisma.service';
import { HOME_CLUSTER } from '../kubernetes/cluster-settings';

export const UNMANAGED_INGRESS_KIND = 'UnmanagedIngress';

export const UNMANAGED_INGRESS_SELECTOR =
  'leaf.dev/managed!=true,acme.cert-manager.io/http01-solver!=true';

export interface UnmanagedIngressReader {
  k8sObject: Pick<PrismaService['k8sObject'], 'findMany'>;
}

export interface HostHolder {
  clusterId: string;
  namespace: string;
}

export function keepIngressHosts(ingress: any): any {
  const { uid, name, namespace, resourceVersion } = ingress?.metadata ?? {};
  const hosts = (ingress?.spec?.rules ?? [])
    .map((rule: any) => rule?.host)
    .filter((host: unknown): host is string => typeof host === 'string' && host.length > 0)
    .map((host: string) => host.toLowerCase());
  return {
    apiVersion: ingress?.apiVersion,
    kind: ingress?.kind,
    metadata: { uid, name, namespace, resourceVersion },
    spec: { rules: [...new Set(hosts)].map((host) => ({ host })) }
  };
}

export async function unmanagedHostHolders(
  db: UnmanagedIngressReader,
  host: string
): Promise<HostHolder[]> {
  return db.k8sObject.findMany({
    where: {
      kind: UNMANAGED_INGRESS_KIND,
      manifest: { path: ['spec', 'rules'], array_contains: [{ host }] }
    },
    select: { clusterId: true, namespace: true }
  });
}

export const onHomeCluster = (holder: HostHolder): boolean => holder.clusterId === HOME_CLUSTER;
