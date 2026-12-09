import type { CoreV1Api } from '@kubernetes/client-node';

export function podLogText(body: unknown): string {
  if (body == null) return '';
  if (typeof body === 'string') return body;
  if (Buffer.isBuffer(body)) return body.toString('utf8');
  if (body instanceof Uint8Array) return Buffer.from(body).toString('utf8');
  try {
    return JSON.stringify(body) ?? '';
  } catch {
    return String(body);
  }
}

const POD_LOG_PATH = /\/api\/v1\/namespaces\/[^/]+\/pods\/[^/]+\/log$/;
const rawLogApis = new WeakSet<object>();

function rawPodLogs(api: CoreV1Api): CoreV1Api {
  if (rawLogApis.has(api) || typeof api.addInterceptor !== 'function') return api;
  rawLogApis.add(api);
  api.addInterceptor((options) => {
    const target = (options as { uri?: unknown }).uri;
    const uri = typeof target === 'string' ? target : ((target as { href?: string })?.href ?? '');
    if (POD_LOG_PATH.test(uri)) options.json = false;
  });
  return api;
}

function restoreErrorBody(error: unknown): void {
  if (!error || typeof error !== 'object') return;
  const err = error as { body?: unknown; response?: { body?: unknown } };
  const text = typeof err.body === 'string' ? err.body : err.response?.body;
  if (typeof text !== 'string') return;
  try {
    const parsed = JSON.parse(text);
    if (typeof err.body === 'string') err.body = parsed;
    if (err.response && typeof err.response.body === 'string') err.response.body = parsed;
  } catch {}
}

export async function readPodLog(
  api: CoreV1Api,
  ...args: Parameters<CoreV1Api['readNamespacedPodLog']>
): Promise<{ body: string }> {
  try {
    const res = await rawPodLogs(api).readNamespacedPodLog(...args);
    return { body: podLogText(res.body) };
  } catch (error) {
    restoreErrorBody(error);
    throw error;
  }
}
