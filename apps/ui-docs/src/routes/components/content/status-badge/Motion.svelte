<script lang="ts">
  import { StatusBadge, resourceStatus } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const STATES = [
    resourceStatus('running'),
    resourceStatus('running', 'building'),
    resourceStatus('failed')
  ];
</script>

<div class="flex flex-wrap justify-center gap-2">
  {#each STATES as _, i (i)}
    <StatusBadge meta={STATES[(i + turn) % STATES.length]} />
  {/each}
</div>
