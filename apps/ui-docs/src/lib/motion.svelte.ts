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

  set(choice: MotionChoice) {
    this.choice = choice;
    write(KEY, choice === 'system' ? null : choice);
    this.#apply();
  }

  #apply() {
    const classes = classesOf(this.choice, this.calm);
    for (const [name, on] of Object.entries(classes))
      document.documentElement.classList.toggle(name, on);
  }
}

export const motion = new DocsMotion();
