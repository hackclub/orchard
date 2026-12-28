import type { TransitionConfig } from 'svelte/transition';

export function renewed(plan: () => TransitionConfig): TransitionConfig {
  let current = plan();
  let used = false;
  return {
    get delay() {
      if (used) current = plan();
      used = true;
      return current.delay ?? 0;
    },
    get duration() {
      return current.duration;
    },
    get easing() {
      return current.easing;
    },
    get css() {
      return current.css;
    }
  };
}
