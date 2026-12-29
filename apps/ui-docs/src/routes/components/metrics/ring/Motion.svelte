<script lang="ts">
  import { Ring } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';

  const steps = new Steps([1, 2, 0]);

  export const replay = steps.replay;

  const frames = [
    [3.1, 46],
    [6.4, 21],
    [1.2, 34]
  ];
</script>

<div class="flex flex-wrap justify-center gap-8">
  <Ring value={frames[steps.at][0]} max={8} label="Memory" detail="{frames[steps.at][0]} of 8 GB" />
  <Ring
    value={frames[steps.at][1]}
    max={50}
    tone="auto"
    label="Storage"
    detail="{frames[steps.at][1]} of 50 GB"
  />
</div>
