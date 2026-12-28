export type StatusPod = {
  status?: string | null;
  restartCount?: number | null;
  lastTerminationReason?: string | null;
  lastExitCode?: number | null;
  containers?: {
    reason?: string | null;
    lastTermination?: { reason?: string | null; exitCode?: number | null } | null;
  }[];
};

const NO_READY_PODS = 'No pod of this app is ready. Check its events and logs.';

export function deploymentStatusMessage(status: string, pods: StatusPod[] = []): string | null {
  if (status !== 'failed' && status !== 'unhealthy') return null;
  const isStatus = (pod: StatusPod, want: string) => pod.status?.toLowerCase() === want;
  const pod =
    pods.find((p) => isStatus(p, 'crashing')) ??
    pods.find((p) => (p.restartCount ?? 0) > 5 && !isStatus(p, 'ready'));
  if (!pod) return NO_READY_PODS;

  const container =
    pod.containers?.find((c) => c.reason || c.lastTermination?.reason) ?? pod.containers?.[0];
  const exitReason = container?.lastTermination?.reason ?? pod.lastTerminationReason;
  const exitCode = container?.lastTermination?.exitCode ?? pod.lastExitCode;
  const restarts = pod.restartCount ?? 0;
  const details = [
    container?.reason,
    exitReason && exitReason !== container?.reason ? `last exit ${exitReason}` : null,
    exitCode == null ? null : `exit code ${exitCode}`,
    restarts > 0 ? `${restarts} restart${restarts === 1 ? '' : 's'}` : null
  ].filter(Boolean);
  return details.length > 0
    ? `A pod keeps failing to start (${details.join(', ')}). Check its logs.`
    : 'A pod keeps failing to start. Check its logs.';
}
