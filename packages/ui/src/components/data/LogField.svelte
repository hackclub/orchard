<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { Search } from '@lucide/svelte';
  import type { Snippet } from 'svelte';
  import { isFiltering } from './log';
  import LogFilterChips from './LogFilterChips.svelte';
  import type { LogPanel } from './log-host.svelte';

  let {
    panel,
    tight = false,
    chips = true,
    width = $bindable(0),
    children = undefined
  }: {
    panel: LogPanel;
    tight?: boolean;
    chips?: boolean;
    width?: number;
    children?: Snippet;
  } = $props();

  const active = $derived(isFiltering(panel.filters));
  const narrowed = $derived(isFiltering({ ...panel.filters, query: '' }));
  const total = $derived(panel.total.toLocaleString());
</script>

<div class="field" class:field--roomy={chips} bind:clientWidth={width}>
  <span class="glyph"><Icon icon={Search} text="footnote" /></span>
  {#if chips}<LogFilterChips {panel} inside />{/if}
  <input
    bind:this={panel.field}
    class="query"
    type="text"
    placeholder={narrowed && chips ? 'Filter' : 'Filter logs'}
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
  <span class="end">
    <span class="count" class:count--hidden={tight && !active} role="status"
      >{#if active}{panel.shown.toLocaleString()}<span class:sr-only={tight}>{' '}of {total}</span
        >{:else}{total}{' '}{panel.total === 1 ? 'line' : 'lines'}{/if}</span
    >
    {@render children?.()}
  </span>
</div>

<style>
  .field {
    display: flex;
    flex: 1 1 0;
    align-items: center;
    gap: var(--gap-control-sm);
    box-sizing: border-box;
    min-width: 0;
    max-width: 34rem;
    height: var(--control-md);
    padding: 0 var(--space-1) 0 var(--space-3);
    border-radius: var(--radius-pill);
    corner-shape: var(--corner-capsule);
    background: var(--console-quiet);
    color: var(--console-faint);
    font-size: var(--text-caption);
    line-height: var(--lh-footnote);
  }
  .field:has(.query:focus-visible) {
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
    color: var(--console-text);
    font: inherit;
    font-size: var(--text-footnote);
    text-overflow: ellipsis;
  }
  .field--roomy .query {
    flex-basis: 6rem;
    min-width: 4rem;
  }
  .query::placeholder {
    color: var(--console-faint);
  }
  @media (pointer: coarse) {
    .query {
      font-size: var(--text-touch);
    }
  }
  .end {
    display: contents;
  }
  .count {
    position: relative;
    flex-shrink: 0;
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .count--hidden {
    display: none;
  }
</style>
