<script lang="ts">
  import { TriangleAlert } from 'lucide-svelte';
  import { capacityTone } from './capacity';
  import type { CapacityListProps } from './types';

  let {
    items,
    format,
    label,
    warning = 0.8,
    error = 0.9,
    missing = 'Not measured',
    class: className = ''
  }: CapacityListProps = $props();

  const rows = $derived(
    items.map((item) => {
      if (item.value === null || !item.max)
        return { ...item, ratio: null, tone: 'neutral', text: missing };
      const ratio = item.value / item.max;
      const show = item.format ?? format;
      return {
        ...item,
        ratio,
        tone: capacityTone(ratio, warning, error),
        text: `${show(item.value)} of ${show(item.max)}, ${Math.round(ratio * 100)}%`
      };
    })
  );
</script>

<div class="capacity {className}">
  <ul class="rows" aria-label={label}>
    {#each rows as row (row.id)}
      <li class="item item--{row.tone}" class:item--missing={row.ratio === null}>
        <span class="track">
          {#if row.ratio !== null}
            <span class="fill" style:width="{Math.min(1, Math.max(0, row.ratio)) * 100}%"></span>
          {/if}
          <span class="name" data-allow-clip title={row.label}
            >{row.label}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
          >
        </span>
        <span class="value"
          >{#if row.tone !== 'neutral'}<TriangleAlert
              size={14}
              aria-label={(row.ratio ?? 0) > 1
                ? 'Over the limit'
                : row.tone === 'error'
                  ? 'Almost full'
                  : 'Filling up'}
            />{/if}{row.text}</span
        >
      </li>
    {/each}
  </ul>
</div>

<style>
  .capacity {
    container: capacity / inline-size;
    width: 100%;
    min-width: 0;
  }
  .rows {
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    gap: 0.25rem 0.75rem;
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    list-style: none;
    --rond: var(--rond-data);
  }
  .item {
    --bar: var(--neutral-8);
    --value: var(--text-default);
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
  }
  .item--warning {
    --bar: var(--status-warning-solid);
    --value: var(--status-warning);
  }
  .item--error {
    --bar: var(--status-error-solid);
    --value: var(--status-error);
  }
  .track {
    position: relative;
    display: flex;
    align-items: center;
    height: 1.75rem;
    min-width: 0;
    overflow: clip;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-8) 10%, transparent);
  }
  .item--missing .track {
    background: repeating-linear-gradient(-45deg, var(--border-default) 0 1px, transparent 1px 6px);
    box-shadow: inset 0 0 0 1px var(--border-default);
  }
  .fill {
    position: absolute;
    inset: 0 auto 0 0;
    min-width: 2px;
    background: color-mix(in oklab, var(--bar) 30%, transparent);
  }
  .name {
    position: relative;
    min-width: 0;
    overflow-x: clip;
    padding-inline: 0.5rem;
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-left: 0.375rem;
    color: var(--text-muted);
    font-size: var(--text-caption);
  }
  .value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.375rem;
    color: var(--value);
    white-space: nowrap;
  }
  .item--missing .value {
    color: var(--text-muted);
  }
  @container capacity (width < 26rem) {
    .rows {
      grid-template-columns: minmax(0, 1fr);
      gap: 0.75rem;
    }
    .item {
      gap: 0.25rem;
    }
    .value {
      justify-content: flex-start;
      padding-left: 0.5rem;
    }
  }
</style>
