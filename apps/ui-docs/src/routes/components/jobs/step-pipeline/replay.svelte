<script lang="ts">
  import { StepPipeline, type JobRunStatus } from '@orchardlabs/ui';
  import { ran } from '../demo';
  import { play } from '$lib/replay';

  let { run }: { run: number } = $props();
  let statuses = $state<JobRunStatus[]>(['succeeded', 'running', 'pending']);

  $effect(() => {
    void run;
    return play(
      [
        () => (statuses = ['running', 'pending', 'pending']),
        () => (statuses = ['succeeded', 'running', 'pending']),
        () => (statuses = ['succeeded', 'succeeded', 'pending']),
        () => (statuses = ['succeeded', 'running', 'pending'])
      ],
      1200
    );
  });
</script>

<div class="w-full max-w-md"><StepPipeline steps={ran(statuses).slice(0, 2)} /></div>
