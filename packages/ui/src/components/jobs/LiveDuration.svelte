<script lang="ts">
  import NumberRoll from '../content/NumberRoll.svelte';
  import type { LiveDurationProps } from './types';

  let { startedAt, finishedAt = null }: LiveDurationProps = $props();

  let now = $state(Date.now());
  const live = $derived(!!startedAt && !finishedAt);

  $effect(() => {
    if (!live) return;
    now = Date.now();
    const timer = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(timer);
  });

  const label = $derived.by(() => {
    if (!startedAt) return null;
    const end = finishedAt ? new Date(finishedAt).getTime() : now;
    const seconds = Math.max(0, Math.round((end - new Date(startedAt).getTime()) / 1000));
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  });
</script>

{#if label}<span class="duration" class:duration--live={live}
    >{#if live}<NumberRoll value={label} />{:else}{label}{/if}</span
  >{/if}

<style>
  .duration {
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-muted);
    transition: color var(--fade-color) var(--curve-out);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .duration--live {
    color: var(--job-live);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
  }
</style>
