<script lang="ts">
  import { StepPipeline } from '@orchardlabs/ui';
  import { ran } from '../demo';

  let { turn }: { turn: number } = $props();

  const STATES = [
    ['succeeded', 'running'],
    ['succeeded', 'succeeded'],
    ['running', 'pending']
  ] as const;
  const steps = $derived(ran([...STATES[turn % STATES.length], 'pending']).slice(0, 2));
</script>

<div class="w-full max-w-md"><StepPipeline {steps} /></div>
