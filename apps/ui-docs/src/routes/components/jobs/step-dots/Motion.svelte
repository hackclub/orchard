<script lang="ts">
  import { StepDots, type JobRunStatus } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const NAMES = ['render', 'send', 'notify'];
  const at = $derived((turn + 1) % (NAMES.length + 1));
  const statusOf = (i: number): JobRunStatus =>
    i < at ? 'succeeded' : i === at ? 'running' : 'pending';
</script>

<StepDots steps={NAMES.map((name, i) => ({ name, status: statusOf(i) }))} />
