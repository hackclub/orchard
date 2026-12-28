import { untrack } from 'svelte';

export function presence(open: () => boolean) {
  let shown = $state(untrack(open));
  $effect.pre(() => {
    if (open()) shown = true;
  });
  return {
    current: () => shown,
    closed: () => {
      shown = false;
    }
  };
}
