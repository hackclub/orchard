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
  import Input from '../forms/Input.svelte';

  let {
    rows,
    format,
    label,
    valueLabel,
    avgLabel,
    emphasis = $bindable(null)
  }: {
    rows: SeriesRow[];
    format: (value: number) => string;
    label: string;
    valueLabel: string;
    avgLabel: string;
    emphasis?: string | null;
  } = $props();

  const FILTER_AT = 6;

  let query = $state('');

  const needle = $derived(query.trim().toLowerCase());
  const shown = $derived(rows.filter((row) => row.label.toLowerCase().includes(needle)));
  const cell = (value: number | null) => (value === null ? '–' : format(value));
</script>

<div class="series">
  {#if rows.length > FILTER_AT}
    <Input size="sm" icon={Search} label="Search series" placeholder="Search" bind:value={query} />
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
      <tbody>
        {#each shown as row (row.id)}
          <tr
            class="row"
            class:row--on={emphasis === row.id}
            onpointerenter={() => (emphasis = row.id)}
            onpointerleave={() => (emphasis = null)}
          >
            <th scope="row" class="name">
              <span class="who" title={row.label}>
                <span class="swatch" class:swatch--dashed={row.dashed} style:--series={row.color}
                ></span>
                <span class="text" data-allow-clip title={row.label}>{row.label}</span>
              </span>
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
    gap: 0.5rem;
    min-width: 0;
  }
  .grid-table {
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
    padding: 0.375rem 0 0.375rem 1rem;
    border-top: 1px solid var(--border-default);
    vertical-align: top;
  }
  thead th {
    border-top: 0;
  }
  .row:hover > *,
  .row--on > * {
    background: var(--bg-hover);
  }
  .name {
    width: 100%;
    max-width: 0;
    padding-left: 0;
    text-align: left;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--text-default);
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
    border-top: 2px solid var(--series);
  }
  .swatch--dashed {
    border-top-style: dashed;
  }
  .finding {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    margin-top: 0.125rem;
    padding-left: 1.25rem;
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
      padding-left: 0.75rem;
    }
  }
</style>
