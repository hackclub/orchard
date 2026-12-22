import type * as k8s from '@kubernetes/client-node';
import { isPullAuthEnvKey } from '../docker/registry-pull-auth';
import { INJECTED_ENV } from '../env/env-adoption';

export interface PodEnvNames {
  pod: string;
  revision: string | null;
  names: string[];
  otherSources: string[];
}

export interface EnvCheck {
  state: 'match' | 'differs' | 'not_running';
  configured: string[];
  missing: string[];
  unexpected: string[];
  injected: string[];
  buildOnly: string[];
  otherSources: string[];
  pods: { name: string; revision: string | null; missing: string[]; unexpected: string[] }[];
  notStarted: { name: string; reason: string | null }[];
}

const sorted = (names: Iterable<string>) => [...new Set(names)].sort();

export function readPodEnvNames(
  app: string,
  pods: readonly k8s.V1Pod[]
): { running: PodEnvNames[]; notStarted: EnvCheck['notStarted'] } {
  const running: PodEnvNames[] = [];
  const notStarted: EnvCheck['notStarted'] = [];
  for (const pod of pods) {
    const finished = pod.status?.phase === 'Succeeded' || pod.status?.phase === 'Failed';
    if (pod.metadata?.deletionTimestamp || finished) continue;
    const containers = pod.spec?.containers ?? [];
    const container = containers.find((c) => c.name === app) ?? containers[0];
    if (!container) continue;
    const name = pod.metadata?.name ?? '';
    const status = pod.status?.containerStatuses?.find((s) => s.name === container.name);
    const started =
      status?.state?.running || status?.state?.terminated || status?.lastState?.terminated;
    if (!started) {
      notStarted.push({ name, reason: status?.state?.waiting?.reason ?? null });
      continue;
    }
    running.push({
      pod: name,
      revision: pod.metadata?.labels?.['pod-template-hash'] ?? null,
      names: sorted((container.env ?? []).map((entry) => entry.name)),
      otherSources: sorted(
        (container.envFrom ?? []).flatMap((source) => [
          ...(source.secretRef?.name ? [`Secret/${source.secretRef.name}`] : []),
          ...(source.configMapRef?.name ? [`ConfigMap/${source.configMapRef.name}`] : [])
        ])
      )
    });
  }
  return { running, notStarted };
}

export function compareEnvNames(
  stored: readonly string[],
  { running, notStarted }: ReturnType<typeof readPodEnvNames>
): EnvCheck {
  const configured = sorted(stored.filter((key) => !isPullAuthEnvKey(key)));
  const isInjected = (key: string) => Object.hasOwn(INJECTED_ENV, key) && !configured.includes(key);
  const pods = running.map(({ pod, revision, names }) => ({
    name: pod,
    revision,
    missing: configured.filter((key) => !names.includes(key)),
    unexpected: names.filter((key) => !configured.includes(key) && !isInjected(key))
  }));
  const missing = sorted(pods.flatMap((pod) => pod.missing));
  const unexpected = sorted(pods.flatMap((pod) => pod.unexpected));
  const differs = missing.length > 0 || unexpected.length > 0;
  return {
    state: pods.length === 0 ? 'not_running' : differs ? 'differs' : 'match',
    configured,
    missing,
    unexpected,
    injected: sorted(running.flatMap((pod) => pod.names.filter(isInjected))),
    buildOnly: sorted(stored.filter(isPullAuthEnvKey)),
    otherSources: sorted(running.flatMap((pod) => pod.otherSources)),
    pods,
    notStarted
  };
}
