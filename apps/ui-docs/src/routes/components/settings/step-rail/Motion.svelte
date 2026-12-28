<script lang="ts">
  import { StepRail, type RailStep } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const at = $derived([1, 2, 3, 0][turn % 4]);
  const steps = $derived<RailStep[]>(
    [
      { id: 'clone', label: 'Get code' },
      { id: 'build', label: 'Build image' },
      { id: 'start', label: 'Start app' }
    ].map((step, i) => ({
      ...step,
      status: i < at ? 'done' : i === at ? 'running' : 'queued',
      durationMs: i < at ? 1200 * (i + 1) : undefined
    }))
  );
</script>

<div class="w-full max-w-64"><StepRail {steps} /></div>
