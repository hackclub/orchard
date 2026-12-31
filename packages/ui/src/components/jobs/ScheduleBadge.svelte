<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { CalendarClock, Hand, Pause } from '@lucide/svelte';
  import { swap } from '../settings/motion.svelte';
  import { describeCron } from './cron';
  import type { ScheduleBadgeProps } from './types';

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
    {label}{#if paused}&nbsp;· paused{/if}
  </span>
</span>

<style>
  .schedule {
    display: inline-flex;
    min-width: 0;
    min-height: 1.5rem;
    padding: 0 var(--space-2);
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
    background: color-mix(in srgb, var(--job-live) 9%, var(--bg-surface));
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--job-live) 22%, var(--border-default));
    color: var(--text-default);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .words {
    display: inline-flex;
    align-items: center;
    gap: var(--gap-hint);
    min-width: 0;
  }
  .words > :global(svg) {
    flex-shrink: 0;
  }
  .schedule--paused {
    background: var(--bg-sunken);
    box-shadow: inset 0 0 0 1px var(--border-default);
    color: var(--text-muted);
  }
</style>
