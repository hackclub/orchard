import type {
  ActivityLabels,
  ActivityPhase,
  Announced,
  Announcement,
  LiveActivity,
  PhaseTone,
  StackAlert
} from './types';

const PHASE_COLOR: Record<PhaseTone, string> = {
  neutral: 'var(--phase-neutral, var(--neutral-5))',
  'amber-soft': 'var(--phase-amber-soft, var(--amber-5))',
  amber: 'var(--amber-7)',
  violet: 'var(--hue-violet)',
  blue: 'var(--blue-7)',
  green: 'var(--green-7)',
  'green-soft': 'var(--phase-green-soft, var(--green-5))'
};

export const phaseColor = (tone: PhaseTone = 'blue') => PHASE_COLOR[tone];

export const LABELS: ActivityLabels = {
  success: 'Done',
  error: 'Failed',
  running: 'Working',
  open: 'Open',
  dismiss: 'Dismiss',
  cancel: 'Cancel'
};

export function clock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function ago(at: number, now: number) {
  const seconds = Math.floor((now - at) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const phaseTime = (phase: ActivityPhase, now: number) =>
  phase.live && phase.since ? phase.ms + Math.max(0, now - phase.since) : phase.ms;

export function elapsed(activity: LiveActivity, now: number) {
  if (activity.startedAt != null)
    return Math.max(0, (activity.finishedAt ?? now) - activity.startedAt);
  return (activity.phases ?? []).reduce((sum, phase) => sum + phaseTime(phase, now), 0);
}

export const timed = ({ startedAt, phases }: LiveActivity) => startedAt != null || !!phases?.length;

export function headline(activity: LiveActivity, labels: ActivityLabels) {
  if (activity.status === 'running') return activity.title;
  return activity.result ?? `${activity.title} ${labels[activity.status].toLowerCase()}`;
}

export const stateOf = (activity: LiveActivity, labels: ActivityLabels) =>
  activity.status === 'running' ? (activity.phase ?? labels.running) : labels[activity.status];

export const announcements = (activities: LiveActivity[], labels: ActivityLabels): Announcement[] =>
  activities.map((activity) => {
    const { id, status, phase, message } = activity;
    const text = [headline(activity, labels), status === 'running' ? phase : message]
      .filter(Boolean)
      .join('. ');
    return { id, state: `${status}: ${text}`, text, urgent: status === 'error' };
  });

export const alertEvents = (alerts: StackAlert[]): Announcement[] =>
  alerts.map(({ id, tone, title, hint }) => ({
    id,
    state: tone,
    text: [title, hint].filter(Boolean).join('. '),
    urgent: tone === 'error'
  }));

export function announce(said: Announced[], events: Announcement[], key: () => number) {
  const same = (a: Announcement, b: Announcement) => a.id === b.id && a.state === b.state;
  const kept = said.filter((old) => events.some((event) => same(event, old)));
  const fresh = events.filter((event) => !kept.some((old) => same(event, old)));
  if (!fresh.length && kept.length === said.length) return said;
  return [...kept, ...fresh.map((event) => ({ ...event, key: key() }))];
}

export const phaseWeight = (ms: number, total: number) => Math.max(ms, total * 0.03);

export function phaseMiddle(weights: number[], index: number, width: number, gap = 2) {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (!(total > 0) || !(index in weights)) return 0;
  const room = width - gap * (weights.length - 1);
  const before = weights.slice(0, index).reduce((sum, weight) => sum + weight, 0);
  return ((before + weights[index] / 2) / total) * room + gap * index;
}
