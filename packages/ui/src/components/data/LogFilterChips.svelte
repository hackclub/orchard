<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { X } from '@lucide/svelte';
  import { arrive, depart, lift, press, reflow, reveal } from '../../motion/index';
  import { isFiltering, NO_FILTERS, rangeLabel } from './log';
  import type { LogPanel } from './log-host.svelte';
  import { tip } from '../overlays/tip.svelte';

  let { panel }: { panel: LogPanel } = $props();

  const chips = $derived(
    [
      panel.filters.level !== 'all' && {
        id: 'level',
        label: panel.filters.level === 'error' ? 'Errors' : 'Warnings and errors',
        clear: { level: 'all' as const }
      },
      isFiltering({
        ...NO_FILTERS,
        range: panel.filters.range,
        from: panel.filters.from,
        to: panel.filters.to
      }) && {
        id: 'time',
        label: rangeLabel(panel.filters),
        clear: { range: 'all' as const, from: null, to: null }
      },
      panel.filters.source !== null && {
        id: 'source',
        label: panel.filters.source,
        clear: { source: null }
      }
    ].filter((chip) => !!chip)
  );
</script>

{#if chips.length}
  <div class="chips" transition:reveal {@attach reflow()}>
    {#each chips as chip (chip.id)}
      <button
        type="button"
        class="chip"
        aria-label="Remove filter {chip.label}"
        {@attach tip(() => `Remove filter ${chip.label}`)}
        in:arrive
        out:depart
        {@attach lift('control')}
        {@attach press('control')}
        onclick={() => {
          panel.change(chip.clear);
          panel.field?.focus();
        }}
      >
        <span class="chip-label">{chip.label}</span>
        <Icon icon={X} text="micro" />
      </button>
    {/each}
  </div>
{/if}

<style>
  .chips {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    min-width: 0;
    padding-top: var(--space-2);
  }
  .chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    height: 1.5rem;
    padding: 0 0.375rem 0 var(--space-2);
    border: none;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: color-mix(in oklab, var(--ink) 9%, transparent);
    color: var(--text-default);
    font-size: var(--text-caption);
    cursor: pointer;
    --motion-also: background-color var(--fade-color) var(--curve-out);
  }
  .chip-label {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @media (hover: hover) and (pointer: fine) {
    .chip:hover {
      background: color-mix(in oklab, var(--ink) 14%, transparent);
    }
  }
  .chip:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  @media (pointer: coarse) {
    .chip::after {
      position: absolute;
      inset: -0.625rem -0.25rem;
      content: '';
    }
  }
</style>
