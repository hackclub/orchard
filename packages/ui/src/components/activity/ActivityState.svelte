<script lang="ts">
  import { Check, CircleAlert } from 'lucide-svelte';
  import ActivityMeter from './ActivityMeter.svelte';
  import type { LiveActivity } from './types';

  let { activity, compact = false }: { activity: LiveActivity; compact?: boolean } = $props();

  const size = $derived(compact ? 16 : 14);
</script>

<span class="state" data-status={activity.status} data-compact={compact || undefined}>
  <span class="layer layer--running">
    <ActivityMeter value={activity.progress} tone={activity.tone} />
  </span>
  <span class="layer layer--success"><Check {size} strokeWidth={2.25} /></span>
  <span class="layer layer--error"><CircleAlert {size} strokeWidth={2.25} /></span>
</span>

<style>
  .state {
    display: grid;
    flex-shrink: 0;
    grid-template-columns: 100%;
    align-items: center;
    justify-items: end;
    width: 2rem;
    height: 1rem;
  }
  .state:not([data-compact]):not([data-status='running']) {
    width: 1rem;
  }
  .layer {
    display: flex;
    grid-area: 1 / 1;
    opacity: 0;
    filter: blur(4px);
    transform: scale(0.4);
    transition:
      opacity var(--fade-in) var(--curve-out),
      filter var(--fade-in) var(--curve-out),
      transform calc(var(--spring-morph-duration) * var(--motion-move)) var(--spring-morph);
  }
  .layer--running {
    transform: scaleX(0.4);
    transform-origin: right center;
  }
  .layer--success {
    color: var(--island-ok, var(--status-success));
  }
  .layer--error {
    color: var(--island-bad, var(--status-error));
  }
  [data-status='running'] > .layer--running,
  [data-status='success'] > .layer--success,
  [data-status='error'] > .layer--error {
    opacity: 1;
    filter: none;
    transform: none;
  }
  :global(html:is(.motion-reduce, .motion-off)) .layer {
    filter: none;
    transform: none;
    transition-property: opacity;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .layer {
      filter: none;
      transform: none;
      transition-property: opacity;
    }
  }
</style>
