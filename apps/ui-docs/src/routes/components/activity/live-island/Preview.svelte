<script lang="ts">
  import { onMount } from 'svelte';
  import { LiveIsland } from '@orchardlabs/ui';
  import { Cycle } from '../cycle.svelte';

  const cycle = new Cycle();
  let box: HTMLElement;

  onMount(() => cycle.attach(box));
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
