<script lang="ts">
  import { untrack } from 'svelte';
  import { LiveIsland } from '@orchardlabs/ui';
  import { motion } from '$lib/motion.svelte';
  import { Cycle } from '../cycle.svelte';

  const cycle = new Cycle();
  let box: HTMLElement;

  $effect(() => {
    void motion.level;
    return untrack(() => cycle.attach(box));
  });
</script>

<div class="h-56 w-full" bind:this={box} data-replay-self>
  <LiveIsland
    inline
    announce={false}
    hold={60_000}
    bind:open={cycle.open}
    activities={cycle.activities}
    labels={{ success: 'Deployed' }}
  />
</div>
