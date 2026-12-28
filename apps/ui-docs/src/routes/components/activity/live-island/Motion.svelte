<script lang="ts">
  import { onMount } from 'svelte';
  import { IconButton, LiveIsland } from '@orchardlabs/ui';
  import { Pause, Play } from 'lucide-svelte';
  import { Cycle } from '../play.svelte';

  const cycle = new Cycle();
  let stage: HTMLElement;

  export const replay = cycle.restart;

  onMount(() => {
    const seen = new IntersectionObserver(([entry]) => cycle.show(entry.intersectionRatio > 0));
    seen.observe(stage);
    return () => {
      seen.disconnect();
      cycle.stop();
    };
  });
</script>

<div class="grid w-full justify-items-center gap-6" bind:this={stage}>
  <div class="h-10 w-full"><LiveIsland inline activities={cycle.activities} hold={60_000} /></div>
  <IconButton
    icon={cycle.paused ? Play : Pause}
    label={cycle.paused ? 'Play the demo' : 'Pause the demo'}
    onclick={cycle.toggle}
  />
</div>
