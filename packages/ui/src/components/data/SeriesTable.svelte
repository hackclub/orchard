<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ArrowDown, ArrowUp, Eye, EyeOff, Search, TriangleAlert } from '@lucide/svelte';
  import { lift, reflow } from '../../motion/index';
  import { appear, onLost, vanish } from './chart-motion.svelte';
  import { arriveCells, departCells } from './list-motion';
  import EmptyState from '../content/EmptyState.svelte';
  import Input from '../forms/Input.svelte';
  import { tip } from '../overlays/tip.svelte';
  import type { SeriesRow, SeriesTableProps } from './types';

  let {
    rows,
    format,
    label,
    valueLabel = 'Now',
    avgLabel = 'Avg',
    shares = false,
    sortable = false,
    hideable = true,
    pickable = true,
    emphasis = $bindable(null),
    isolated = $bindable(null),
    hidden = $bindable([]),
    class: className = ''
  }: SeriesTableProps = $props();

  type Column = 'label' | 'avg' | 'min' | 'max' | 'value' | 'share';

  const FILTER_AT = 6;

  let query = $state('');
  let search = $state<HTMLInputElement | null>(null);
  let sorted = $state<{ by: Column; down: boolean } | null>(null);

  const filters = $derived(rows.length > FILTER_AT);
  const needle = $derived(filters ? query.trim().toLowerCase() : '');
  const shown = $derived.by(() => {
    const found = rows.filter((row) => row.label.toLowerCase().includes(needle));
    if (!sortable || !sorted) return found;
    const { by, down } = sorted;
    return found.sort((a, b) => {
      const way = down ? -1 : 1;
      if (by === 'label') return a.label.localeCompare(b.label, 'en', { numeric: true }) * way;
      const [x, y] = [a[by] ?? null, b[by] ?? null];
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      return (x - y) * way;
    });
  });
  const columns = $derived<{ by: Column; name: string }[]>([
    ...(avgLabel === valueLabel ? [] : [{ by: 'avg' as const, name: avgLabel }]),
    ...(avgLabel === 'Min' ? [] : [{ by: 'min' as const, name: 'Min' }]),
    ...(avgLabel === 'Max' ? [] : [{ by: 'max' as const, name: 'Max' }]),
    { by: 'value', name: valueLabel },
    ...(shares ? [{ by: 'share' as const, name: 'Share' }] : [])
  ]);
  const findings = $derived(rows.some((row) => !!row.finding));
  const long = $derived(
    rows.some((row) => columns.some(({ by }) => by !== 'label' && cellOf(row, by).length > 9))
  );
  const switches = $derived(hideable && rows.length > 1);
  const front = $derived(rows.some((row) => row.id === emphasis) ? emphasis : null);
  const back = () => (emphasis = shown.some((row) => row.id === isolated) ? isolated : null);

  onLost(
    () => rows.map((row) => row.id),
    (lost) => {
      if (lost(isolated)) isolated = null;
      if (lost(emphasis)) emphasis = isolated;
    }
  );

  function pin(id: string, button: HTMLElement) {
    isolated = isolated === id ? null : id;
    emphasis = isolated ?? (button.closest('tr')?.matches(':hover, :focus-within') ? id : null);
  }

  function sort(by: Column) {
    const first = by !== 'label';
    sorted =
      sorted?.by !== by ? { by, down: first } : sorted.down === first ? { by, down: !first } : null;
  }

  function clear() {
    query = '';
    search?.focus();
  }

  function show(id: string) {
    isolated = null;
    hidden = hidden.includes(id) ? hidden.filter((other) => other !== id) : [...hidden, id];
    emphasis = null;
  }

  const away = (id: string) => (isolated ? isolated !== id : hidden.includes(id));

  const cellOf = (row: SeriesRow, by: Column) => {
    if (by === 'share') return row.share == null ? '–' : `${(row.share * 100).toFixed(1)}%`;
    return by === 'label' ? row.label : cell(row[by]);
  };

  const cell = (value: number | null) => (value === null ? '–' : format(value));
</script>

{#snippet named(row: SeriesRow)}
  <span class="swatch" class:swatch--dashed={row.dashed} style:--series={row.color}></span>
  <span class="text" data-allow-clip>{row.label}</span>
{/snippet}

{#snippet head(by: Column, name: string)}
  <th
    scope="col"
    class={by === 'label' ? 'name' : `num num--${by}`}
    aria-sort={!sortable || sorted?.by !== by
      ? undefined
      : sorted.down
        ? 'descending'
        : 'ascending'}
  >
    {#if sortable}<button
        type="button"
        class="sort"
        onclick={() => sort(by)}
        {@attach lift('control')}
        >{#if sorted?.by === by}{@const Arrow = sorted.down ? ArrowDown : ArrowUp}<Icon
            icon={Arrow}
            text="micro"
          />{/if}<span>{name}</span></button
      >{:else}{name}{/if}
  </th>
{/snippet}

<div class="series {className}" class:series--long={long} class:series--findings={findings}>
  {#if filters}
    <div in:appear out:vanish>
      <Input
        size="sm"
        icon={Search}
        label="Filter series"
        placeholder="Filter series"
        bind:value={query}
        bind:element={search}
      />
    </div>
  {/if}
  {#if shown.length}
    <table class="grid-table" aria-label={label}>
      <thead>
        <tr>
          {@render head('label', 'Series')}
          {#if findings}<th scope="col" class="finding finding--beside">Findings</th>{/if}
          {#each columns as column (column.by)}{@render head(column.by, column.name)}{/each}
        </tr>
      </thead>
      {#key needle}
        <tbody {@attach reflow()}>
          {#each shown as row (row.id)}
            <tr
              class="row"
              class:row--on={front === row.id}
              class:row--dim={front !== null && front !== row.id}
              class:row--away={away(row.id)}
              data-series={row.id}
              onpointerenter={() => (emphasis = row.id)}
              onpointerleave={back}
              in:arriveCells
              out:departCells
            >
              <th scope="row" class="name">
                <span class="lead">
                  {#if pickable}
                    <button
                      type="button"
                      class="who"
                      {@attach tip(() => row.label)}
                      aria-pressed={isolated === row.id}
                      onfocus={(event) => {
                        if (event.currentTarget.matches(':focus-visible')) emphasis = row.id;
                      }}
                      onblur={back}
                      onclick={(event) =>
                        switches && event.altKey ? show(row.id) : pin(row.id, event.currentTarget)}
                      {@attach lift('control')}
                    >
                      {@render named(row)}
                    </button>
                  {:else}
                    <span class="who who--still" {@attach tip(() => row.label)}
                      >{@render named(row)}</span
                    >
                  {/if}
                  {#if switches}
                    <button
                      type="button"
                      class="eye"
                      {@attach lift('control')}
                      aria-label="{hidden.includes(row.id) ? 'Show' : 'Hide'} {row.label}"
                      onclick={() => show(row.id)}
                      {@attach tip(() => (hidden.includes(row.id) ? 'Show' : 'Hide'))}
                    >
                      {#if hidden.includes(row.id)}<Icon icon={EyeOff} text="micro" />{:else}<Icon
                          icon={Eye}
                          text="micro"
                        />{/if}
                    </button>
                  {/if}
                </span>
                {#if row.finding}
                  <span class="finding finding--under"
                    ><Icon icon={TriangleAlert} text="micro" />{row.finding}</span
                  >
                {/if}
              </th>
              {#if findings}
                <td
                  class="finding finding--beside"
                  {@attach row.finding ? tip(() => row.finding ?? '') : undefined}
                  >{row.finding ?? ''}</td
                >
              {/if}
              {#each columns as column (column.by)}
                <td class="num num--{column.by}">{cellOf(row, column.by)}</td>
              {/each}
            </tr>
          {/each}
        </tbody>
      {/key}
    </table>
  {:else}
    <EmptyState
      size="sm"
      kind="filtered"
      title="No series match “{query.trim()}”"
      clearLabel="Clear search"
      onclear={clear}
    />
  {/if}
</div>

<style>
  .series {
    container: series / inline-size;
    display: flex;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
    --dim: 0.3;
  }
  :global(html.contrast-high) .series {
    --dim: 1;
  }
  @media (prefers-contrast: more) {
    .series {
      --dim: 1;
    }
  }
  .grid-table {
    position: relative;
    width: calc(100% + var(--space-2) * 2);
    margin-inline: calc(var(--space-2) * -1);
    border-collapse: separate;
    border-spacing: 0;
    color: var(--text-faint);
    font-size: var(--text-caption);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-caption);
    --rond: var(--rond-data);
  }
  th {
    font-weight: var(--weight-regular);
  }
  th,
  td {
    padding: 0 0 0 var(--space-2);
    line-height: 1.5rem;
    vertical-align: top;
  }
  thead th {
    line-height: 1.25rem;
  }
  :is(th, td):last-child {
    padding-right: var(--space-2);
  }
  .row > * {
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .row > :first-child {
    border-start-start-radius: calc(var(--radius-row) * var(--corner-scale));
    border-end-start-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .row > :last-child {
    border-start-end-radius: calc(var(--radius-row) * var(--corner-scale));
    border-end-end-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .row--on > * {
    background: var(--bg-hover);
  }
  @media (hover: hover) and (pointer: fine) {
    .row:hover > * {
      background: var(--bg-hover);
    }
  }
  .row .swatch {
    transition: opacity var(--fade-color) var(--curve-out);
  }
  .row--dim .swatch {
    opacity: var(--dim);
  }
  .row--dim :is(.who, .num) {
    color: var(--text-muted);
  }
  .row--away:not(.row--dim) {
    opacity: 0.6;
  }
  .sort {
    --lift-shadow: none;
    display: inline-flex;
    align-items: center;
    gap: 0.125rem;
    max-width: 100%;
    height: 1.25rem;
    padding: 0;
    border: 0;
    border-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  [aria-sort] .sort {
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .sort:hover {
      color: var(--text-default);
    }
  }
  .lead {
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
    min-width: 0;
  }
  .eye {
    --lift-shadow: none;
    position: relative;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.5rem;
    height: 1.5rem;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--text-faint);
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    .eye:hover {
      background: var(--float-hover);
      color: var(--text-default);
    }
  }
  .eye:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .name {
    width: 100%;
    max-width: 0;
    text-align: left;
  }
  .row:global([data-leaving]) .name {
    max-width: none;
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    min-width: 0;
    height: 1.5rem;
    margin-left: -0.375rem;
    padding: 0 0.375rem;
    border: 0;
    border-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-default);
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .who--still {
    cursor: default;
  }
  .who[aria-pressed='true'] {
    background: var(--float-hover);
    box-shadow: var(--mark-edge);
  }
  .text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .swatch {
    flex-shrink: 0;
    width: 0.75rem;
    height: 2px;
    border-radius: 1px;
    background: var(--series);
  }
  .swatch--dashed {
    background: repeating-linear-gradient(to right, var(--series) 0 3px, transparent 3px 5px);
  }
  .finding {
    color: var(--status-warning);
  }
  .finding--under {
    display: none;
    align-items: center;
    gap: var(--gap-hint);
    padding: 0 0 var(--space-1) calc(0.75rem + var(--gap-control));
    line-height: var(--lh-caption);
  }
  .finding--beside {
    width: 60%;
    max-width: 0;
    padding-left: var(--space-2);
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  th.finding--beside {
    color: inherit;
    font-weight: inherit;
  }
  .series--findings .name {
    width: 40%;
  }
  @container series (width < 32rem) {
    .finding--under {
      display: flex;
    }
    .finding--beside {
      display: none;
    }
    .series--findings .name {
      width: 100%;
    }
  }
  .num {
    min-width: 5.25rem;
    text-align: right;
    white-space: nowrap;
  }
  td.num--value {
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  @container series (width < 24rem) {
    .num--avg {
      display: none;
    }
  }
  @container series (width < 40rem) {
    .series--long :is(.num--avg, .num--min, .num--max) {
      display: none;
    }
  }
  @container series (width < 26rem) {
    .num--min {
      display: none;
    }
    .num {
      min-width: 0;
    }
  }
  @container series (width < 24rem) {
    .lead {
      min-width: 8rem;
    }
    .num--max {
      display: none;
    }
    .series--long .num {
      padding-left: var(--space-1);
    }
    .series--long .lead {
      min-width: 7.5rem;
    }
    .series--long .num--share {
      display: none;
    }
  }
  @media (pointer: coarse) {
    th,
    td,
    thead th {
      line-height: 2.75rem;
    }
    .sort,
    .who,
    .eye {
      height: 2.75rem;
    }
    .sort,
    .who {
      min-width: 2.75rem;
    }
    .num .sort {
      justify-content: flex-end;
    }
    .eye {
      width: 2.75rem;
    }
  }
</style>
