<script lang="ts">
  import { scrollStop } from '../overlays/scroll';
  import { tip as titled } from '../overlays/tip.svelte';
  import { chartTime, isDaily } from './chart';
  import { rowsOf } from './chart-data';
  import type { ChartDataProps } from './types';

  let {
    series,
    from,
    to,
    format,
    label,
    height = 240,
    most = 200,
    class: className = ''
  }: ChartDataProps = $props();

  const rows = $derived(rowsOf(series, from, to).reverse());
  const shown = $derived(rows.slice(0, most));
  const daily = $derived(isDaily(series));
  const left = $derived(rows.length - shown.length);
</script>

<div class="data {className}" style:--most="{height}px">
  <div class="scroll" role="region" aria-label="{label}, numbers" {@attach scrollStop}>
    <table aria-label="{label}, numbers">
      <thead>
        <tr>
          <th scope="col" class="time">Time</th>
          {#each series as item (item.id)}<th scope="col"
              ><span class="name" data-truncates {@attach titled(() => item.label ?? item.id)}
                >{item.label ?? item.id}</span
              ></th
            >{/each}
        </tr>
      </thead>
      <tbody>
        {#each shown as row (row.x)}
          <tr>
            <th scope="row" class="time">{chartTime(row.x, to - from, true, daily)}</th>
            {#each row.values as value, i (i)}
              <td class:none={value === null}>{value === null ? 'No data' : format(value)}</td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
    {#if left > 0}
      <p>
        {shown.length.toLocaleString('en')} newest of {rows.length.toLocaleString('en')} times
      </p>
    {/if}
  </div>
</div>

<style>
  .data {
    --row: calc(1.5rem + var(--space-1) * 2 + 1px);
    box-sizing: border-box;
    min-width: 0;
    padding: var(--space-2) var(--data-pad, var(--space-4));
    border-radius: calc(var(--data-corner, var(--radius-data)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--data-fill, var(--data-ground, var(--bg-surface)));
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-title-3);
    --rond: var(--rond-data);
  }
  .scroll {
    margin-inline: calc(var(--space-2) * -1);
    padding-inline: var(--space-2);
    --scroll-r: min(var(--radius-floor), var(--space-2) / var(--corner-scale));
    border-radius: calc(var(--scroll-r) * var(--corner-scale));
    corner-shape: var(--corner);
    max-height: max(var(--row) * 2, round(down, var(--most) - var(--space-2) * 2, var(--row)));
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding-top: var(--row);
  }
  .scroll:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
  }
  th,
  td {
    padding: var(--space-1) 0 var(--space-1) var(--space-4);
    border-bottom: 1px solid var(--border-default);
    font-weight: var(--weight-regular);
    text-align: right;
    white-space: nowrap;
  }
  td {
    color: var(--text-default);
  }
  tbody tr:last-child > * {
    border-bottom-color: transparent;
  }
  .none {
    color: var(--text-muted);
  }
  thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    background: var(--data-ground, var(--bg-surface));
  }
  .name {
    display: block;
    max-width: 12rem;
    margin-left: auto;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .time {
    padding-left: 0;
    text-align: left;
  }
  p {
    margin: 0;
    padding-top: var(--space-2);
  }
</style>
