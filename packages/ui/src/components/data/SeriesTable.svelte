<script lang="ts" module>
  export type SeriesRow = {
    id: string;
    label: string;
    color: string;
    dashed: boolean;
    avg: number | null;
    min: number | null;
    max: number | null;
    value: number | null;
    finding: string | null;
  };
</script>

<script lang="ts">
  import { Search, TriangleAlert } from 'lucide-svelte';
  import { lift, reflow } from '../../motion/index';
  import { appear, onLost, vanish } from './chart-motion.svelte';
  import { arriveCells, departCells } from './list-motion';
  import Input from '../forms/Input.svelte';
  import { tip } from '../overlays/tip.svelte';

  let {
    rows,
    format,
    label,
    valueLabel,
    avgLabel,
    emphasis = $bindable(null),
    pinned = $bindable(null)
  }: {
    rows: SeriesRow[];
    format: (value: number) => string;
    label: string;
    valueLabel: string;
    avgLabel: string;
    emphasis?: string | null;
    pinned?: string | null;
  } = $props();

  const FILTER_AT = 6;

  let query = $state('');

  const filters = $derived(rows.length > FILTER_AT);
  const needle = $derived(filters ? query.trim().toLowerCase() : '');
  const shown = $derived(rows.filter((row) => row.label.toLowerCase().includes(needle)));
  const front = $derived(rows.some((row) => row.id === emphasis) ? emphasis : null);
  const back = () => (emphasis = shown.some((row) => row.id === pinned) ? pinned : null);

  onLost(
    () => rows.map((row) => row.id),
    (lost) => {
      if (lost(pinned)) pinned = null;
      if (lost(emphasis)) emphasis = pinned;
    }
  );

  function pin(id: string) {
    pinned = pinned === id ? null : id;
    emphasis = pinned ?? id;
  }

  const cell = (value: number | null) => (value === null ? '–' : format(value));
</script>

<div class="series">
  {#if filters}
    <div in:appear out:vanish>
      <Input
        size="sm"
        icon={Search}
        label="Search series"
        placeholder="Search"
        bind:value={query}
      />
    </div>
  {/if}
  {#if shown.length}
    <table class="grid-table" aria-label={label}>
      <thead>
        <tr>
          <th scope="col" class="name">Series</th>
          <th scope="col" class="num num--avg">{avgLabel}</th>
          <th scope="col" class="num num--min">Min</th>
          <th scope="col" class="num">Max</th>
          <th scope="col" class="num">{valueLabel}</th>
        </tr>
      </thead>
      {#key needle}
        <tbody {@attach reflow()}>
          {#each shown as row (row.id)}
            <tr
              class="row"
              class:row--dim={front !== null && front !== row.id}
              data-series={row.id}
              onpointerenter={() => (emphasis = row.id)}
              onpointerleave={back}
              in:arriveCells
              out:departCells
            >
              <th scope="row" class="name">
                <button
                  type="button"
                  class="who"
                  {@attach tip(() => row.label)}
                  aria-pressed={pinned === row.id}
                  onfocus={(event) => {
                    if (event.currentTarget.matches(':focus-visible')) emphasis = row.id;
                  }}
                  onblur={back}
                  onclick={() => pin(row.id)}
                  {@attach lift('control')}
                >
                  <span class="swatch" class:swatch--dashed={row.dashed} style:--series={row.color}
                  ></span>
                  <span class="text" data-allow-clip>{row.label}</span>
                </button>
                {#if row.finding}
                  <span class="finding"
                    ><TriangleAlert size={12} aria-hidden="true" />{row.finding}</span
                  >
                {/if}
              </th>
              <td class="num num--avg">{cell(row.avg)}</td>
              <td class="num num--min">{cell(row.min)}</td>
              <td class="num">{cell(row.max)}</td>
              <td class="num num--value">{cell(row.value)}</td>
            </tr>
          {/each}
        </tbody>
      {/key}
    </table>
  {:else}
    <p class="none">No series match "{query.trim()}"</p>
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
    width: 100%;
    border-collapse: collapse;
    color: var(--text-muted);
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
    padding: var(--space-1) 0 var(--space-1) var(--space-4);
    border-top: 1px solid var(--border-default);
    line-height: 1.5rem;
    vertical-align: top;
  }
  thead th {
    border-top: 0;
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
  .name {
    width: 100%;
    max-width: 0;
    padding-left: 0;
    text-align: left;
  }
  .row:global([data-leaving]) .name {
    max-width: none;
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--gap-control);
    max-width: calc(100% + 0.375rem);
    height: 1.5rem;
    margin-left: -0.375rem;
    padding: 0 0.375rem;
    border: 0;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--text-default);
    font: inherit;
    text-align: start;
    cursor: pointer;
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
    background: repeating-linear-gradient(90deg, var(--series) 0 4px, transparent 4px 6px);
  }
  .finding {
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
    padding-left: calc(0.75rem + var(--gap-control));
    line-height: var(--lh-caption);
    color: var(--status-warning);
  }
  .num {
    min-width: 4rem;
    text-align: right;
    white-space: nowrap;
  }
  .num--value {
    color: var(--text-default);
    font-weight: var(--weight-medium);
  }
  .none {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  @container series (width < 18rem) {
    .num--avg {
      display: none;
    }
  }
  @container series (width < 26rem) {
    .num--min {
      display: none;
    }
    .num {
      min-width: 0;
      padding-left: var(--space-3);
    }
  }
</style>
