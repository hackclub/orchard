import type { Snippet } from 'svelte';

export type JobRunStatus =
  | 'pending'
  | 'running'
  | 'succeeded'
  | 'failed'
  | 'canceled'
  | 'skipped'
  | 'timed_out';

export type JobStepType = 'app' | 'image' | 'script';
export type JobScriptRuntime = 'bash' | 'python' | 'node';

export interface JobRunMark {
  id: string;
  number: number;
  status: JobRunStatus;
}

export interface JobSummary {
  name: string;
  description?: string | null;
  projectName?: string;
  scheduleCron: string | null;
  timeZone?: string | null;
  enabled: boolean;
  lastRun?: {
    status: JobRunStatus;
    startedAt: string | null;
    finishedAt: string | null;
    createdAt?: string;
  } | null;
  recentRuns?: JobRunMark[];
}

export interface JobCardProps {
  job: JobSummary;
  href: string;
  next?: string;
  editHref?: string;
  runHref?: (run: JobRunMark) => string;
  starting?: boolean;
  onrun: () => void;
  ontogglepause: () => void;
  ondelete: () => void;
}

export interface RunHistoryStripProps {
  runs: JobRunMark[];
  href?: (run: JobRunMark) => string;
  slots?: number;
}

export interface ScheduleBadgeProps {
  scheduleCron: string | null;
  timeZone?: string | null;
  enabled?: boolean;
}

export interface LiveDurationProps {
  startedAt: string | null;
  finishedAt?: string | null;
}

export interface PipelineStep {
  stepOrder: number;
  name: string;
  type: JobStepType;
  summary?: string | null;
  runStep?: {
    status: JobRunStatus;
    startedAt: string | null;
    finishedAt: string | null;
  };
}

export interface StepPipelineProps<T extends PipelineStep = PipelineStep> {
  steps: T[];
  expandable?: boolean;
  expanded?: number;
  detail?: Snippet<[T]>;
}

export interface StepDotsProps {
  steps: { name: string; status: JobRunStatus }[];
}

export interface StepLogsProps {
  text: string | null;
  running?: boolean;
  truncated?: boolean;
  loading?: boolean;
  onrefresh?: () => void;
  height?: string;
  filename?: string;
  formatTime?: (time: number) => string;
  formatText?: (text: string) => string;
  expanded?: boolean;
  children?: Snippet;
}

export interface JobStepDraft {
  name: string;
  type: JobStepType;
  deploymentId: string;
  image: string;
  command: string;
  script: string;
  scriptRuntime: JobScriptRuntime;
  envVars: { key: string; value: string | null; secret?: boolean }[];
  cpuRequestMilli: number | null;
  memoryRequestBytes: string | null;
  timeoutSeconds: number;
  retries: number;
}

export interface ScheduleFieldProps {
  scheduleCron?: string | null;
}

export interface JobFormProps {
  name?: string;
  description?: string;
  scheduleCron?: string | null;
  concurrencyPolicy?: 'allow' | 'forbid';
  steps?: JobStepDraft[];
  deployments?: { id: string; name: string }[];
  lead?: Snippet;
}
