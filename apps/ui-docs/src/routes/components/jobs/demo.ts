import {
  emptyStepDraft,
  type JobRunMark,
  type JobRunStatus,
  type JobStepDraft,
  type JobSummary,
  type PipelineStep
} from '@orchardlabs/ui';

const MINUTE = 60_000;
let opened = 0;

function start() {
  const now = Date.now();
  if (now - opened > 5000) opened = now;
  return opened;
}

export const LONG = 'reconcile-every-storefront-order-with-the-payment-provider';

export const LOGS = 'starting render\nprocessed 1284 records in 2.3s\ndone';

export const DEPLOYMENTS = [
  { id: 'mailer', name: 'mailer' },
  { id: 'storefront', name: 'storefront' }
];

export const at = (minutesAgo: number) => new Date(start() - minutesAgo * MINUTE).toISOString();

export const marks = (statuses: JobRunStatus[], last = 43): JobRunMark[] =>
  statuses.map((status, i) => ({ id: `run-${last - i}`, number: last - i, status }));

export const job = (patch: Partial<JobSummary> = {}): JobSummary => ({
  name: 'weekly-digest',
  description: 'Build and send the weekly newsletter',
  projectName: 'Mercury',
  scheduleCron: '0 14 * * 5',
  timeZone: 'UTC',
  enabled: true,
  lastRun: { status: 'succeeded', startedAt: at(31), finishedAt: at(30.5) },
  recentRuns: marks(['succeeded', 'succeeded', 'failed', 'succeeded']),
  ...patch
});

export const plan = (): PipelineStep[] => [
  { stepOrder: 1, name: 'render', type: 'app', summary: 'bin/render-digest' },
  { stepOrder: 2, name: 'resize', type: 'image', summary: 'ghcr.io/acme/resize:2' },
  { stepOrder: 3, name: 'send', type: 'script', summary: 'bash script' }
];

export const ran = (statuses: JobRunStatus[]): PipelineStep[] =>
  plan().map((step, i) => {
    const status = statuses[i];
    const waiting = status === 'pending' || status === 'skipped';
    return {
      ...step,
      runStep: {
        status,
        startedAt: waiting ? null : at(status === 'running' ? 0.2 : 3 - i),
        finishedAt: waiting || status === 'running' ? null : at(2.6 - i)
      }
    };
  });

export const drafts = (): JobStepDraft[] => [
  {
    ...emptyStepDraft('app'),
    name: 'render',
    deploymentId: 'mailer',
    command: 'bin/render-digest'
  },
  { ...emptyStepDraft('script'), name: 'send', script: 'curl -fsS https://example.com/send' }
];
