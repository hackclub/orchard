<script lang="ts" module>
  import { isFiltering, NO_FILTERS, rangeLabel } from './log';
  import type { LogFilters } from './types';

  const chipsOf = (filters: LogFilters) =>
    [
      filters.level !== 'all' && {
        id: 'level',
        label: filters.level === 'error' ? 'Errors' : 'Warnings and errors',
        clear: { level: 'all' as const }
      },
      isFiltering({
        ...NO_FILTERS,
        range: filters.range,
        from: filters.from,
        to: filters.to
      }) && {
        id: 'time',
        label: rangeLabel(filters),
        clear: { range: 'all' as const, from: null, to: null }
      },
      filters.source !== null && {
        id: 'source',
        label: filters.source,
        clear: { source: null }
      }
    ].filter((chip) => !!chip);
</script>

<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { X } from '@lucide/svelte';
  import { arrive, depart, lift, press, reflow, reveal } from '../../motion/index';
  import type { LogPanel } from './log-host.svelte';
  import { tip } from '../overlays/tip.svelte';

  let {
    panel,
    inside = false,
    ruler = false,
    need = $bindable(0)
  }: { panel: LogPanel; inside?: boolean; ruler?: boolean; need?: number } = $props();

  const CAP = 12;

  const chips = $derived(chipsOf(panel.filters));
  let row = $state<HTMLElement>();
  let total = $state(0);

  $effect(() => {
    void chips;
    if (!ruler || !row) return;
    const cap = CAP * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const long = [...row.children].some((chip) => (chip as HTMLElement).offsetWidth > cap);
    need = long ? Infinity : total;
  });
</script>

{#snippet list()}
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
{/snippet}

{#if ruler}
  <div class="ruler" aria-hidden="true" data-allow-clip>
    <div class="ruler-row" bind:this={row} bind:offsetWidth={total}>
      {#each chips as chip (chip.id)}
        <span class="ghost"
          ><span class="ghost-label">{chip.label}</span><Icon icon={X} text="micro" /></span
        >
      {/each}
    </div>
  </div>
{:else if inside}
  <div class="chips chips--inside" class:chips--none={!chips.length} {@attach reflow()}>
    {@render list()}
  </div>
{:else if chips.length}
  <div class="chips" transition:reveal {@attach reflow()}>{@render list()}</div>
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
  .chips--inside {
    flex: 0 1 auto;
    flex-wrap: nowrap;
    gap: var(--gap-control-sm);
    padding-top: 0;
  }
  .chips--none {
    display: none;
  }
  .chips--inside .chip {
    flex: 0 0 auto;
    max-width: 12rem;
  }
  .ruler {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
    visibility: hidden;
    pointer-events: none;
  }
  .ruler-row {
    display: flex;
    gap: var(--gap-control-sm);
    width: max-content;
  }
  .ghost {
    display: inline-flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    padding: 0 0.375rem 0 var(--space-2);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
  }
  .ghost-label {
    white-space: nowrap;
  }
  .chip {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    max-width: 100%;
    height: 1.375rem;
    padding: 0 0.375rem 0 var(--space-2);
    border: none;
    border-radius: var(--radius-pill);
    corner-shape: var(--corner-capsule);
    background: color-mix(in oklab, var(--accent) 14%, transparent);
    color: var(--console-text);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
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
      background: color-mix(in oklab, var(--accent) 22%, transparent);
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
