<script lang="ts">
  import { tip } from '../overlays/tip.svelte';
  import { TriangleAlert } from 'lucide-svelte';
  import { reflow } from '../../motion/index';
  import { capacityTone } from './capacity';
  import Meter from '../content/Meter.svelte';
  import { arriveRow, departRow } from './list-motion';
  import type { CapacityListProps } from './types';

  let {
    items,
    format,
    label,
    warning = 0.8,
    error = 0.9,
    marker = undefined,
    missing = 'Not measured',
    class: className = ''
  }: CapacityListProps = $props();

  const rows = $derived(
    items.map((item) => {
      if (item.value === null || !item.max)
        return { ...item, ratio: null, tone: 'neutral' as const, text: missing };
      const ratio = item.value / item.max;
      const show = item.format ?? format;
      const [used, max] = [show(item.value), show(item.max)];
      return {
        ...item,
        ratio,
        tone: capacityTone(ratio, warning, error),
        amount: capacityText(used, max),
        spoken: `${used} of ${max}`
      };
    })
  );
</script>

<div class="capacity {className}">
  <ul class="rows" aria-label={label} {@attach reflow()}>
    {#each rows as row (row.id)}
      <li class="item item--{row.tone}" in:arriveRow out:departRow>
        <span class="name" data-allow-clip title={row.label}
          >{row.label}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
        >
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
        <span class="use"
          ><Meter value={row.ratio} missing={row.ratio === null} tone={row.tone} /></span
        >
      </li>
    {/each}
  </ul>
</div>

<style>
  .capacity {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    width: 100%;
    min-width: 0;
  }
  .rows {
    display: grid;
    position: relative;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    list-style: none;
  }
  .item {
    --value: var(--text-muted);
    display: flex;
    flex-wrap: wrap;
    gap: var(--gap-label) var(--gap-row);
    align-items: center;
    min-width: 0;
  }
  .item--warning {
    --value: var(--status-warning);
  }
  .item--error {
    --value: var(--status-error);
  }
  .name {
    flex: 1 1 6rem;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-left: var(--space-2);
    color: var(--text-muted);
    font-size: var(--text-caption);
    font-weight: var(--weight-regular);
  }
  .use {
    flex-basis: 100%;
  }
  .value {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    color: var(--value);
    transition: color var(--fade-color) var(--curve-out);
    white-space: nowrap;
  }
</style>
