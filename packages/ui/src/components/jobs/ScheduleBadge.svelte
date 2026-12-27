<script lang="ts">
  import { CalendarClock, Hand, Pause } from 'lucide-svelte';
  import { describeCron } from './cron';
  import type { ScheduleBadgeProps } from './types';

  let { scheduleCron, timeZone = null, enabled = true }: ScheduleBadgeProps = $props();

  const label = $derived(scheduleCron ? describeCron(scheduleCron, timeZone) : 'Manual only');
  const paused = $derived(!!scheduleCron && !enabled);
</script>

<span class="schedule" class:schedule--paused={paused}>
  {#if !scheduleCron}
    <Hand size={12} aria-hidden="true" />
  {:else if enabled}
    <CalendarClock size={12} aria-hidden="true" />
  {:else}
    <Pause size={12} aria-hidden="true" />
  {/if}
  {label}{#if paused}&nbsp;· paused{/if}
</span>

<style>
  .schedule {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0.5rem;
    border: 1px solid color-mix(in srgb, var(--job-live) 22%, var(--border-default));
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in srgb, var(--job-live) 9%, var(--bg-surface));
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: 600;
  }
  .schedule--paused {
    border-color: var(--border-default);
    background: var(--bg-sunken);
    color: var(--text-muted);
  }
</style>
