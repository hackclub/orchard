import type { ProgressTone } from '../../contracts';
import type {
  ActivityLabels,
  ActivityPhase,
  Announced,
  Announcement,
  LiveActivity,
  PhaseTone,
  StackAlert
} from './types';

const PHASE_TONE: Record<PhaseTone, ProgressTone> = {
  neutral: 'idle',
  'amber-soft': 'warning-soft',
  amber: 'warning',
  violet: 'violet',
  blue: 'info',
  green: 'success',
  'green-soft': 'success-soft'
};

export const phaseTone = (tone: PhaseTone = 'blue') => PHASE_TONE[tone];

export const phaseColor = (tone: PhaseTone = 'blue') => `var(--progress-${phaseTone(tone)})`;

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

export const PHASE_BAR = { height: 6, inset: 0, gap: 2 } as const;

const LEAST = 0.03;

export function phaseShares(times: readonly number[], progress = 1) {
  const room = Math.min(1, Math.max(LEAST * times.length, progress));
  const total = times.reduce((sum, ms) => sum + ms, 0);
  if (!(total > 0)) return times.map(() => room / times.length);
  const short = new Set<number>();
  for (;;) {
    const long = times.reduce((sum, ms, i) => (short.has(i) ? sum : sum + ms), 0);
    const left = room - LEAST * short.size;
    const shares = times.map((ms, i) => (short.has(i) ? LEAST : (ms / long) * left));
    const under = shares.flatMap((share, i) => (!short.has(i) && share < LEAST ? [i] : []));
    if (!under.length || short.size + under.length >= times.length)
      return under.length ? times.map(() => room / times.length) : shares;
    for (const i of under) short.add(i);
  }
}

export function phaseSpans(shares: readonly number[], width: number, gap = 2) {
  const room = width - gap * Math.max(0, shares.length - 1);
  const total = Math.max(
    1,
    shares.reduce((sum, share) => sum + share, 0)
  );
  let before = 0;
  return shares.map((weight, i) => {
    const share = weight / total;
    const left = before * room + gap * i;
    before += share;
    return { left, right: left + share * room };
  });
}

export function phaseMiddle(shares: readonly number[], index: number, width: number, gap = 2) {
  const span = phaseSpans(shares, width, gap)[index];
  return span ? (span.left + span.right) / 2 : 0;
}

export function phaseAt(shares: readonly number[], x: number, width: number, gap = 2) {
  let best = -1;
  let nearest = Infinity;
  phaseSpans(shares, width, gap).forEach(({ left, right }, i) => {
    const away = Math.max(0, left - x, x - right);
    if (away >= nearest) return;
    nearest = away;
    best = i;
  });
  return best;
}
