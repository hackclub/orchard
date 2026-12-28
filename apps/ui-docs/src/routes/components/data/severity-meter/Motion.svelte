<script lang="ts">
  import { SeverityMeter, type Severity } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const LEVELS: Severity[] = ['critical', 'high', 'medium', 'low'];
</script>

<div class="flex flex-wrap justify-center gap-6">
  {#each LEVELS as _, i (i)}
    <SeverityMeter severity={LEVELS[(i + turn) % LEVELS.length]} />
  {/each}
</div>
