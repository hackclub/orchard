<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Button, Swap } from '@orchardlabs/ui';

  const HOLD = 1100;
  let on = $state(true);
  let back: ReturnType<typeof setTimeout> | undefined;

  export function replay() {
    clearTimeout(back);
    on = false;
    back = setTimeout(() => (on = true), HOLD);
  }

  onDestroy(() => clearTimeout(back));
</script>

<div class="grid w-full justify-items-center gap-4">
  <Swap key={on}><p class="text-title-3">{on ? 'Running' : 'Stopped'}</p></Swap><Button
    size="sm"
    onclick={() => {
      clearTimeout(back);
      on = !on;
    }}>{on ? 'Stop' : 'Start'}</Button
  >
</div>
