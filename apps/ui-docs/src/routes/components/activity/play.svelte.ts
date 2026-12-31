import type { LiveActivity } from '@orchardlabs/ui';
import { building, pushing, steps } from './demo';

const STEP = 1200;
const REST = 2600;

export class Play {
  activities = $state<LiveActivity[]>([]);
  running = $derived(this.activities.some((activity) => activity.status === 'running'));
  #timers = new Set<ReturnType<typeof setTimeout>>();

  first = () => this.#phase(0, Date.now());

  start = (outcome: 'success' | 'error' = 'success') => {
    this.stop();
    const all = steps();
    const startedAt = Date.now();
    const last = outcome === 'success' ? all.length : 3;
    for (let i = 0; i < last; i++) this.#at(i * STEP, () => this.#phase(i, startedAt));
    this.#at(last * STEP, () => this.#finish(outcome));
  };

  retry = () => {
    this.start('success');
    this.#at(steps().length * STEP + STEP, () => this.start('success'));
  };

  several = (outcome: 'success' | 'error') => {
    this.stop();
    const startedAt = Date.now();
    const preview = { ...building, id: 'preview', context: 'Preview' };
    this.activities = [building, preview, pushing].map((activity) => ({ ...activity, startedAt }));
    this.#at(STEP, () => this.#finish(outcome, [building.id, preview.id]));
    this.#at(STEP * 2, () => this.#finish(outcome, [pushing.id]));
  };

  many = () => {
    this.stop();
    const startedAt = Date.now();
    this.activities = Array.from({ length: 16 }, (_, i) => ({
      ...building,
      id: `site-${i + 1}`,
      title: `Site ${i + 1}`,
      startedAt
    }));
    this.#at(STEP * 2, () => this.#finish('success', ['site-2']));
  };

  underway = () => {
    this.stop();
    const startedAt = Date.now() - 300_000;
    for (let i = 0; i < 20; i++)
      this.#at(i * 250, () => {
        this.activities = [{ ...building, progress: 0.5 + i / 40, startedAt }];
      });
    this.#at(5000, () => this.#finish('success'));
  };

  loop = (outcome: 'success' | 'error' = 'success') => {
    this.start(outcome);
    const steps = outcome === 'success' ? 5 : 3;
    this.#at(steps * STEP + REST, () => this.loop(outcome === 'success' ? 'error' : 'success'));
  };

  dismiss = (id: string) => {
    this.activities = this.activities.filter((activity) => activity.id !== id);
  };

  stop = () => {
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers.clear();
  };

  #at(ms: number, run: () => void) {
    const timer = setTimeout(() => {
      this.#timers.delete(timer);
      run();
    }, ms);
    this.#timers.add(timer);
  }

  #phase(index: number, startedAt: number) {
    const now = Date.now();
    const all = steps(index + 1);
    this.activities = [
      {
        ...building,
        phase: all[index].label,
        tone: all[index].tone,
        progress: index ? index / 5 : undefined,
        startedAt,
        phases: all.map((phase, i) => ({
          ...phase,
          ms: i < index ? STEP : 0,
          live: i === index,
          since: i === index ? now : undefined
        }))
      }
    ];
  }

  #finish(outcome: 'success' | 'error', ids = [building.id]) {
    this.activities = this.activities.map((activity) =>
      ids.includes(activity.id)
        ? {
            ...activity,
            status: outcome,
            progress: outcome === 'success' ? 1 : activity.progress,
            result: `${activity.title} ${outcome === 'success' ? 'deployed' : 'failed'}`,
            message: outcome === 'error' ? 'Build ran out of memory at 512 MB' : activity.message,
            finishedAt: Date.now(),
            phases: activity.phases?.map((phase) => ({ ...phase, ms: STEP, live: false }))
          }
        : activity
    );
  }
}

const BEATS: { phase?: number; outcome?: 'success' | 'error'; hold: number }[] = [
  { phase: 0, hold: 1800 },
  { phase: 1, hold: 1400 },
  { phase: 2, hold: 2600 },
  { phase: 3, hold: 1600 },
  { outcome: 'success', hold: 2600 },
  { phase: 0, hold: 1600 },
  { phase: 2, hold: 2600 },
  { outcome: 'error', hold: 3000 }
];

export class Cycle {
  #pausedAt = $state<number>();
  paused = $derived(this.#pausedAt !== undefined);
  #beat = $state(0);
  #startedAt = $state(Date.now());
  #since = $state(Date.now());
  #seen = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  activities = $derived.by((): LiveActivity[] => {
    const { phase, outcome } = BEATS[this.#beat];
    const last = phase ?? (outcome === 'success' ? 4 : 2);
    const all = steps(last + 1);
    return [
      {
        ...building,
        id: 'blog',
        title: 'Blog',
        status: outcome ?? 'running',
        phase: outcome ? undefined : all[last].label,
        tone: all[last].tone,
        progress: outcome === 'success' ? 1 : phase === 0 ? undefined : (last + 0.6) / 5,
        result: outcome && (outcome === 'success' ? 'Blog is ready' : 'Blog failed'),
        message: outcome === 'error' ? 'Build ran out of memory at 512 MB' : building.message,
        startedAt: this.#startedAt,
        finishedAt: outcome ? this.#since : this.#pausedAt,
        phases: all.map((step, i) => {
          const live = !outcome && i === last;
          const held = this.#pausedAt === undefined ? 0 : this.#pausedAt - this.#since;
          return {
            ...step,
            ms: live ? held : step.ms / 10,
            live,
            since: live && !this.paused ? this.#since : undefined
          };
        })
      }
    ];
  });

  restart = () => {
    this.#pausedAt = undefined;
    this.#go(0);
  };

  toggle = () => {
    const now = Date.now();
    if (this.#pausedAt === undefined) {
      this.#pausedAt = now;
      this.stop();
      return;
    }
    this.#startedAt += now - this.#pausedAt;
    this.#since += now - this.#pausedAt;
    this.#pausedAt = undefined;
    this.#wait();
  };

  show = (seen: boolean) => {
    this.#seen = seen;
    if (seen) this.#wait();
    else this.stop();
  };

  stop = () => clearTimeout(this.#timer);

  #go(beat: number) {
    this.#beat = beat % BEATS.length;
    this.#since = Date.now();
    if (BEATS[this.#beat].phase === 0) this.#startedAt = this.#since;
    this.#wait();
  }

  #wait() {
    this.stop();
    if (this.paused || !this.#seen) return;
    this.#timer = setTimeout(() => this.#go(this.#beat + 1), BEATS[this.#beat].hold);
  }
}
