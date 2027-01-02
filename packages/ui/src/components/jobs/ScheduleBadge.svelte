<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { CalendarClock, Hand, Pause } from '@lucide/svelte';
  import { swap } from '../settings/motion.svelte';
  import { describeCron } from './cron';
  import type { ScheduleBadgeProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { scheduleCron, timeZone = null, enabled = true }: ScheduleBadgeProps = $props();

  const label = $derived(scheduleCron ? describeCron(scheduleCron, timeZone) : 'Manual only');
  const paused = $derived(!!scheduleCron && !enabled);
</script>

<span class="schedule" class:schedule--paused={paused}>
  <span class="words" {@attach swap(() => `${scheduleCron}:${enabled}`)}>
    {#if !scheduleCron}
      <Icon icon={Hand} text="micro" />
    {:else if enabled}
      <Icon icon={CalendarClock} text="micro" />
    {:else}
      <Icon icon={Pause} text="micro" />
    {/if}
    <span class="text" data-truncates {@attach tip(() => (paused ? `${label} · paused` : label))}
      >{label}{#if paused}&nbsp;· paused{/if}</span
    >
  </span>
</span>

<style>
  .schedule {
    display: inline-flex;
    min-width: 0;
    padding: var(--space-1) var(--space-2);
    border: 1px solid transparent;
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    background: color-mix(in srgb, var(--job-live) 9%, var(--bg-surface));
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-semibold);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .words {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-width: 0;
  }
  .words > :global(svg) {
    flex-shrink: 0;
  }
  .text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .schedule--paused {
    background: var(--bg-sunken);
    color: var(--text-muted);
  }
</style>
