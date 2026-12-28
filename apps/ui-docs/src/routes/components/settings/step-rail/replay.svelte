<script lang="ts">
  import { StepRail, type RailStep } from '@orchardlabs/ui';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  const names = [
    { id: 'clone', label: 'Get code' },
    { id: 'build', label: 'Build image' },
    { id: 'start', label: 'Start app' }
  ];
  let at = $state(1);
  const steps = $derived<RailStep[]>(
    names.map((step, i) => ({
      ...step,
      status: i < at ? 'done' : i === at ? 'running' : 'queued',
      durationMs: i < at ? 1200 : undefined
    }))
  );

  $effect(() => {
    void run;
    return play(
      [() => (at = 0), () => (at = 1), () => (at = 2), () => (at = 3), () => (at = 1)],
      1100
    );
  });
</script>

<div class="w-full max-w-64"><StepRail {steps} /></div>
