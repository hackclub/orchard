import type { MotionLevel } from '@orchardlabs/ui/motion';
import { read, write } from './theme.svelte';

export type MotionChoice = MotionLevel | 'system';

const KEY = 'ui-docs:motion';
const QUERY = '(prefers-reduced-motion: reduce)';

export const LEVELS: { value: MotionLevel; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'reduced', label: 'Reduced' },
  { value: 'off', label: 'Off' }
];

export function classesOf(choice: MotionChoice, calm: boolean) {
  const level = choice === 'system' ? (calm ? 'reduced' : 'full') : choice;
  return {
    'motion-reduce': level !== 'full',
    'motion-off': level === 'off',
    'motion-full': choice === 'full'
  };
}

class DocsMotion {
  choice = $state<MotionChoice>('system');
  calm = $state(false);
  level = $derived<MotionLevel>(
    this.choice === 'system' ? (this.calm ? 'reduced' : 'full') : this.choice
  );

  init() {
    const query = matchMedia(QUERY);
    const stored = read(KEY);
    this.choice = LEVELS.find(({ value }) => value === stored)?.value ?? 'system';
    this.calm = query.matches;
    this.#apply();
    const changed = () => {
      this.calm = query.matches;
      this.#apply();
    };
    query.addEventListener('change', changed);
    return () => query.removeEventListener('change', changed);
  }

  apply() {
    const { classList, dataset } = document.documentElement;
    classList.toggle('motion-reduce', this.level !== 'full');
    classList.toggle('motion-off', this.level === 'off');
    classList.toggle('motion-full', this.choice === 'full' && this.system === 'reduced');
    if (this.following) dataset.motionSystem = '';
    else delete dataset.motionSystem;
  }

  set(level: string) {
    if (!isLevel(level)) return;
    this.choice = level;
    try {
      localStorage.setItem(KEY, level);
    } catch {
      return;
    }
  }
}

export const motion = new DocsMotion();
