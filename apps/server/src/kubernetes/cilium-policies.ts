import type { CustomObjectsApi } from '@kubernetes/client-node';
import type { CiliumPolicy } from './security-policies';

const GROUP = 'cilium.io';
const VERSION = 'v2';
const PLURAL = 'ciliumnetworkpolicies';
const ATTEMPTS = 3;

function statusOf(err: any): number | undefined {
  return err?.response?.statusCode ?? err?.statusCode;
}

export async function readCiliumPolicy(
  api: CustomObjectsApi,
  namespace: string,
  name: string
): Promise<CiliumPolicy | null> {
  try {
    const { body } = await api.getNamespacedCustomObject(GROUP, VERSION, namespace, PLURAL, name);
    return body as CiliumPolicy;
  } catch (err) {
    if (statusOf(err) === 404) return null;
    throw err;
  }
}

export async function applyCiliumPolicy(
  api: CustomObjectsApi,
  policy: CiliumPolicy,
  opts: { optional?: boolean; keep?: (live: CiliumPolicy) => boolean } = {}
): Promise<void> {
  const { name, namespace } = policy.metadata;
  for (let attempt = 1; ; attempt += 1) {
    try {
      await api.createNamespacedCustomObject(GROUP, VERSION, namespace, PLURAL, policy);
      return;
    } catch (err) {
      const code = statusOf(err);
      if (opts.optional && (code === 404 || code === 403)) return;
      if (code !== 409) throw err;
    }
    const live = await readCiliumPolicy(api, namespace, name);
    if (!live && attempt < ATTEMPTS) continue;
    if (live && opts.keep?.(live)) return;
    try {
      await api.replaceNamespacedCustomObject(GROUP, VERSION, namespace, PLURAL, name, {
        ...policy,
        metadata: { ...policy.metadata, resourceVersion: live?.metadata.resourceVersion }
      });
      return;
    } catch (err) {
      const code = statusOf(err);
      if (attempt >= ATTEMPTS || (code !== 409 && code !== 404)) throw err;
    }
  }
}
