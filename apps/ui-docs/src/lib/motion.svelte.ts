import { MediaQuery } from 'svelte/reactivity';
import type { MotionLevel } from '@orchardlabs/ui/motion';

const KEY = 'ui-docs:motion';
const LEVELS: MotionLevel[] = ['full', 'reduced', 'off'];

const isLevel = (value: string | null): value is MotionLevel =>
  LEVELS.includes(value as MotionLevel);

class DocsMotion {
  choice = $state<MotionLevel | null>(null);
  #reduced = new MediaQuery('prefers-reduced-motion: reduce');

  get system(): MotionLevel {
    return this.#reduced.current ? 'reduced' : 'full';
  }

  get level(): MotionLevel {
    return this.choice ?? this.system;
  }

  get following() {
    return this.choice === null && this.system === 'reduced';
  }

  init() {
    try {
      const stored = localStorage.getItem(KEY);
      this.choice = isLevel(stored) ? stored : null;
    } catch {
      this.choice = null;
    }
  }

  apply() {
    const { classList, dataset } = document.documentElement;
    classList.toggle('motion-reduce', this.level !== 'full');
    classList.toggle('motion-off', this.level === 'off');
    classList.toggle('motion-full', this.choice === 'full');
    if (this.following) dataset.motionSystem = '';
    else delete dataset.motionSystem;
  }

  set(level: string) {
    if (!isLevel(level)) return;
    this.choice = level === this.system ? null : level;
    try {
      if (this.choice) localStorage.setItem(KEY, this.choice);
      else localStorage.removeItem(KEY);
    } catch {
      return;
    }
  }
}

export const motion = new DocsMotion();
