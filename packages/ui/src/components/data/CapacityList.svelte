<script lang="ts">
  import { TriangleAlert } from 'lucide-svelte';
  import { reflow } from '../../motion/index';
  import NumberRoll from '../content/NumberRoll.svelte';
  import Track from '../content/Track.svelte';
  import { capacityText, capacityTone, capacityWord } from './capacity';
  import { appear, vanish } from './chart-motion.svelte';
  import { arriveRow, departRow } from './list-motion';
  import type { CapacityListProps } from './types';
  import { tip } from '../overlays/tip.svelte';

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
        return {
          ...item,
          ratio: null,
          tone: 'neutral' as const,
          amount: missing,
          percent: null,
          word: ''
        };
      const ratio = item.value / item.max;
      const show = item.format ?? format;
      const tone = capacityTone(ratio, warning, error);
      return {
        ...item,
        ratio,
        tone: tone === 'neutral' ? ('success' as const) : tone,
        amount: capacityText(show(item.value), show(item.max)),
        percent: Math.round(ratio * 100),
        word: capacityWord(ratio, tone)
      };
    })
  );
</script>

<ul class="capacity {className}" aria-label={label} {@attach reflow()}>
  {#each rows as row (row.id)}
    <li
      class="item"
      class:item--missing={row.ratio === null}
      data-tone={row.tone}
      in:arriveRow
      out:departRow
    >
      <span
        class="name"
        data-allow-clip
        {@attach tip(
          (el) =>
            el.scrollWidth > el.clientWidth + 1 &&
            (row.detail ? `${row.label}, ${row.detail}` : row.label)
        )}
        >{row.label}{#if row.detail}<span class="detail">{row.detail}</span>{/if}</span
      >
      <span class="value" {@attach tip(() => row.amount)}>{row.amount}</span>
      {#if row.percent !== null}
        <span class="percent">
          {#if row.word}
            <span class="mark" in:appear out:vanish
              ><TriangleAlert size={14} strokeWidth={2.25} aria-label={row.word} /></span
            >
          {/if}
          <NumberRoll value="{row.percent}%" />
        </span>
      {/if}
      <span class="bar">
        <Track
          value={row.ratio ?? 0}
          tone={row.tone}
          marker={row.ratio === null ? undefined : marker}
        />
      </span>
    </li>
  {/each}
</ul>

<style>
  .capacity {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto max-content;
    gap: var(--gap-field) var(--gap-row);
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    list-style: none;
    --rond: var(--rond-data);
  }
  .item {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    gap: var(--gap-related) var(--gap-row);
    align-items: baseline;
  }
  .name {
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-callout);
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-left: var(--space-2);
    color: var(--text-muted);
    font-size: var(--text-callout);
    font-weight: var(--weight-regular);
  }
  .value {
    color: var(--text-muted);
    text-align: right;
    white-space: nowrap;
  }
  .item--missing .value {
    grid-column: 2 / -1;
  }
  .percent {
    display: flex;
    align-items: baseline;
    justify-content: flex-end;
    gap: var(--space-1);
    color: var(--text-default);
    font-size: var(--text-body);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-callout);
    white-space: nowrap;
  }
  .mark {
    display: flex;
    flex-shrink: 0;
    align-self: center;
    color: var(--progress-warning);
  }
  [data-tone='error'] .mark {
    color: var(--progress-error);
  }
  .bar {
    grid-column: 1 / -1;
  }
  .item--missing .bar {
    opacity: 0.6;
  }
</style>
