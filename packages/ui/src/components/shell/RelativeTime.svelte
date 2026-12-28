<script lang="ts">
  import { elapsedSince } from './clock.svelte';
  import { hint } from '../navigation/hint';
  import type { RelativeTimeProps } from './types';

  let { date }: RelativeTimeProps = $props();

  const at = $derived(date == null ? null : new Date(date));

  const dated = (day: Date) =>
    `${day.getDate()} ${day.toLocaleDateString('en', { month: 'short' })} ${day.getFullYear()}`;

  const label = $derived.by(() => {
    if (!at || Number.isNaN(at.getTime())) return '';
    const s = Math.floor(elapsedSince(at.getTime()) / 1000);
    if (s < 60) return 'just now';
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.floor(h / 24);
    if (d <= 7) return d === 1 ? '1 day ago' : `${d} days ago`;
    return dated(at);
  });

  const full = $derived(
    at && !Number.isNaN(at.getTime())
      ? at.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
      : ''
  );
</script>

{#if label}<time class="rt" datetime={at?.toISOString()} {@attach hint(() => full)}>{label}</time
  >{/if}

<style>
  .rt {
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
</style>
