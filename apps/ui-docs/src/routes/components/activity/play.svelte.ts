import type { LiveActivity } from '@orchardlabs/ui';
import { building, steps } from './demo';

const STEP = 1200;

export class Play {
  activities = $state<LiveActivity[]>([]);
  running = $derived(this.activities.some((activity) => activity.status === 'running'));
  #timers = new Set<ReturnType<typeof setTimeout>>();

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
        progress: index / 5,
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

  #finish(outcome: 'success' | 'error') {
    this.activities = this.activities.map((activity) => ({
      ...activity,
      status: outcome,
      progress: outcome === 'success' ? 1 : activity.progress,
      result: outcome === 'success' ? 'Storefront deployed' : 'Storefront failed',
      message: outcome === 'error' ? 'Build ran out of memory at 512 MB' : activity.message,
      finishedAt: Date.now(),
      phases: activity.phases?.map((phase) => ({ ...phase, ms: STEP, live: false }))
    }));
  }
}
