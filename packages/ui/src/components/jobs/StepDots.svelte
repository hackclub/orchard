<script lang="ts">
  import { runStatus } from '../content/status';
  import type { JobRunStatus, StepDotsProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { steps }: StepDotsProps = $props();

  const word = (status: JobRunStatus) => runStatus(status).label.toLowerCase();

  function toneOf(status: JobRunStatus) {
    if (status === 'succeeded' || status === 'running') return status;
    if (status === 'failed' || status === 'timed_out') return 'failed';
    if (status === 'skipped' || status === 'canceled') return 'skipped';
    return 'pending';
  }
</script>

<span
  class="dots"
  role="img"
  aria-label={steps.map((step) => `${step.name} ${word(step.status)}`).join(', ')}
>
  {#each steps as step, i (i)}
    <span
      class="dot dot--{toneOf(step.status)}"
      {@attach tip(() => `${step.name} · ${word(step.status)}`)}
    ></span>
  {/each}
</span>

<style>
  .dots {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--gap-hint);
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    transition:
      background-color var(--fade-color) var(--curve-out),
      scale calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop);
  }
  .dot--succeeded {
    background: color-mix(in srgb, var(--job-done) 75%, var(--bg-surface));
  }
  .dot--failed {
    background: color-mix(in srgb, var(--status-error) 80%, var(--bg-surface));
  }
  .dot--running {
    background: var(--job-live);
    scale: calc(1 + 0.25 * var(--motion-move));
  }
  .dot--pending {
    box-shadow: inset 0 0 0 1.5px var(--border-strong);
  }
  .dot--skipped {
    background: var(--border-default);
  }
</style>
