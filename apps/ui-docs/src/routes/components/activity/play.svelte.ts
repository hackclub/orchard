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
