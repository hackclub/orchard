<script lang="ts">
  import { Search } from 'lucide-svelte';
  import { isFiltering } from './log';
  import type { LogPanel } from './log-host.svelte';

  let { panel, tight = false }: { panel: LogPanel; tight?: boolean } = $props();

  const active = $derived(isFiltering(panel.filters));
  const total = $derived(panel.total.toLocaleString());
</script>

<div class="field">
  <span class="glyph"><Search size={14} strokeWidth={1.75} aria-hidden="true" /></span>
  <input
    bind:this={panel.field}
    class="query"
    type="text"
    placeholder="Filter logs"
    aria-label="Filter logs"
    spellcheck="false"
    autocomplete="off"
    value={panel.filters.query}
    oninput={(event) => panel.change({ query: event.currentTarget.value })}
    onkeydown={(event) => {
      if (event.key !== 'Escape' || !panel.filters.query) return;
      event.stopPropagation();
      panel.change({ query: '' });
    }}
  />
  <span class="count" class:count--hidden={tight && !active} role="status"
    >{#if active}{panel.shown.toLocaleString()} of {total}{:else}{total}{' '}{panel.total === 1
        ? 'line'
        : 'lines'}{/if}</span
  >
</div>

<style>
  .field {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: var(--gap-control-sm);
    box-sizing: border-box;
    min-width: 0;
    max-width: 28rem;
    height: var(--control-sm);
    padding: 0 var(--space-1) 0 var(--space-2);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--ink) 6%, transparent);
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
  }
  .field:has(.query:focus) {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .glyph {
    display: flex;
    flex-shrink: 0;
  }
  .query {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: none;
    outline: none;
    background: none;
    color: var(--text-default);
    font: inherit;
    text-overflow: ellipsis;
  }
  .query::placeholder {
    color: var(--text-muted);
  }
  @media (pointer: coarse) {
    .query {
      font-size: 1rem;
    }
  }
  .count {
    flex-shrink: 0;
    padding: 0 var(--space-1);
    border-radius: calc(
      max(var(--radius-floor), var(--radius-control-sm) - var(--space-1)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--ink) 5%, transparent);
    font-size: var(--text-micro);
    line-height: var(--space-5);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .count--hidden {
    display: none;
  }
</style>
