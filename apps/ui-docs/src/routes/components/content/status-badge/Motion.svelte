<script lang="ts">
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';
  import { Steps } from '$lib/steps.svelte';

  const steps = new Steps([1, 2, 0]);

  export const replay = steps.replay;

  const frames = [
    [resourceStatus('running'), resourceStatus('running', 'building'), resourceStatus('failed')],
    [resourceStatus('running', 'building'), resourceStatus('running'), resourceStatus('stopped')],
    [resourceStatus('failed'), resourceStatus('failed'), resourceStatus('running', 'building')]
  ];
</script>

<div class="flex flex-wrap justify-center gap-2">
  {#each frames[steps.at] as meta, i (i)}<StatusBadge {meta} />{/each}
</div>
