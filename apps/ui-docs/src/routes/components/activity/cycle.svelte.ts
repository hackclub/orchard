import type { LiveActivity } from '@orchardlabs/ui';
import { pushing, queued, steps } from './demo';

const BEAT = 1700;
const SOON = 500;

type Outcome = 'success' | 'error';
type Scene = { at: number; run: () => void };

export class Cycle {
  activities = $state<LiveActivity[]>([]);
  open = $state(false);
  #timer: ReturnType<typeof setTimeout> | undefined;
  #scenes: Scene[] = [];
  #next = 0;
  #seen = false;
  #held = false;
  #marks: Record<string, number> = {};

  constructor() {
    this.#scenes = [...this.#run('success', 3), ...this.#run('error', 1)];
    this.#scenes[0].run();
    this.#next = 1;
  }

  attach(box: HTMLElement) {
    const watch = new IntersectionObserver(([entry]) => {
      this.#seen = entry.isIntersecting;
      this.#sync();
    });
    watch.observe(box);
    const hold = (held: boolean) => () => {
      this.#held = held;
      this.#sync();
    };
    const [enter, leave] = [hold(true), hold(false)];
    const replay = () => this.replay();
    const hidden = () => this.#sync();
    box.addEventListener('pointerenter', enter);
    box.addEventListener('pointerleave', leave);
    box.addEventListener('focusin', enter);
    box.addEventListener('focusout', leave);
    box.addEventListener('replay', replay);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      watch.disconnect();
      clearTimeout(this.#timer);
      document.removeEventListener('visibilitychange', hidden);
    };
  }

  replay() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    this.#held = false;
    this.#next = 0;
    this.#step(SOON);
  }

  #sync() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (this.#seen && !this.#held && !document.hidden)
      this.#timer = setTimeout(() => this.#step(), BEAT);
  }

  #step(after?: number) {
    this.#scenes[this.#next].run();
    this.#next = (this.#next + 1) % this.#scenes.length;
    const wait = after ?? this.#scenes[this.#next].at;
    if (this.#held || document.hidden) return;
    this.#timer = setTimeout(() => this.#step(), wait);
  }

  #run(outcome: Outcome, others: number): Scene[] {
    const crowd = [queued, pushing, { ...queued, id: 'mail', title: 'Mail' }].slice(0, others - 1);
    const show = (main: LiveActivity, open: boolean, rest: LiveActivity[] = []) => {
      this.activities = [main, ...rest];
      this.open = open;
    };
    const working = (index: number, progress: number | undefined, fresh = true) => {
      const now = Date.now();
      if (fresh) this.#marks[index] = now;
      if (index === 0) this.#marks = { 0: now };
      const since = this.#marks[index];
      const phases = steps(index + 1).map((phase, i) => ({
        ...phase,
        ms: i < index ? this.#marks[i + 1] - this.#marks[i] || BEAT : 0,
        live: i === index,
        since: i === index ? since : undefined
      }));
      const { label, tone } = phases[index];
      return {
        id: `storefront-${outcome}`,
        title: 'Storefront',
        context: 'Shop',
        status: 'running',
        phase: label,
        tone,
        progress,
        message: 'Add gift cards to checkout',
        startedAt: this.#marks[0],
        phases
      } satisfies LiveActivity;
    };
    const finish = () => {
      const last = this.activities[0];
      const now = Date.now();
      const phases = last.phases?.map((phase) => ({
        ...phase,
        ms: phase.live && phase.since ? now - phase.since : phase.ms,
        live: false
      }));
      return {
        ...last,
        status: outcome,
        progress: outcome === 'success' ? 1 : last.progress,
        result: outcome === 'success' ? 'Storefront deployed' : 'Storefront failed',
        message: outcome === 'success' ? last.message : 'Build ran out of memory at 512 MB',
        finishedAt: now,
        phases
      } satisfies LiveActivity;
    };
    const scenes: Scene[] = [
      { at: BEAT, run: () => show(working(0, undefined), false) },
      { at: BEAT, run: () => show(working(2, 0.18), false) },
      { at: BEAT, run: () => show(working(2, 0.44, false), true) },
      { at: BEAT, run: () => show(working(2, 0.7, false), true) }
    ];
    if (outcome === 'success')
      scenes.push(
        { at: BEAT, run: () => show(working(3, 0.88), true) },
        { at: BEAT, run: () => show(finish(), false) },
        { at: BEAT * 1.3, run: () => show(this.activities[0], false, crowd) },
        { at: BEAT, run: () => show(this.activities[0], true, crowd) },
        { at: BEAT * 1.4, run: () => show(this.activities[0], false) }
      );
    else scenes.push({ at: BEAT, run: () => show(finish(), false) });
    return scenes;
  }
}
