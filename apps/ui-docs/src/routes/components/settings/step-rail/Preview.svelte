<script lang="ts">
  import { StepRail, type RailStep } from '@orchardlabs/ui';

  const steps: RailStep[] = [
    { id: 'clone', label: 'Get code', status: 'done', durationMs: 1200 },
    { id: 'build', label: 'Build image', status: 'running' },
    { id: 'start', label: 'Start app', status: 'queued' }
  ];
</script>

<div class="w-full max-w-64"><StepRail {steps} /></div>
