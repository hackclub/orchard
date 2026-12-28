<script lang="ts">
  import { StepLogs } from '@orchardlabs/ui';
  import { LOGS } from '../demo';

  let { turn }: { turn: number } = $props();

  const waiting = $derived(turn % 2 === 1);
</script>

<div class="w-full max-w-md"><StepLogs text={waiting ? null : LOGS} running={waiting} /></div>
