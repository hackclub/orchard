<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { tip } from '../overlays/tip.svelte';
  import { TriangleAlert } from '@lucide/svelte';
  import { reflow } from '../../motion/index';
  import { fade } from '../content/flow';
  import NumberRoll from '../content/NumberRoll.svelte';
  import { swap } from '../content/swap.svelte';
  import { capacityTone, capacityWord } from './capacity';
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
        return { ...item, ratio: null, tone: 'neutral' as const, amount: missing, share: null };
      const ratio = item.value / item.max;
      const show = item.format ?? format;
      return {
        ...item,
        ratio,
        tone: capacityTone(ratio, warning, error),
        amount: `${show(item.value)} of ${show(item.max)} · `,
        share: `${Math.round(ratio * 100)}%`
      };
    })
  );
</script>

<div class="capacity {className}">
  <ul class="rows" aria-label={label} {@attach reflow()}>
    {#each rows as row (row.id)}
      <li
        class="item item--{row.tone}"
        class:item--missing={row.ratio === null}
        in:arriveRow
        out:departRow
      >
        <span class="track">
          {#if row.ratio !== null}
            <span class="fill" style:--ratio={Math.min(1, Math.max(0, row.ratio))}></span>
            {#if marker !== undefined}
              <span class="tick tick--mark" style:left="{Math.min(1, Math.max(0, marker)) * 100}%"
              ></span>
            {/if}
          {/if}
          <span class="tick tick--warning" style:left="{warning * 100}%"></span>
          <span class="tick tick--error" style:left="{error * 100}%"></span>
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
        </span>
        <span class="value">
          {#if row.ratio !== null && row.tone !== 'neutral'}
            <span class="alarm" in:fade out:fade
              ><Icon
                icon={TriangleAlert}
                text="footnote"
                aria-label={capacityWord(row.ratio, row.tone)}
              /></span
            >
          {/if}
          <span class="amount"
            ><span {@attach swap(() => row.amount)}>{row.amount}</span>{#if row.share}<NumberRoll
                value={row.share}
              />{/if}</span
          >
        </span>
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
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    font-variant-numeric: tabular-nums;
    line-height: var(--lh-callout);
    list-style: none;
    --rond: var(--rond-data);
  }
  :global(html.contrast-high) .item,
  :global(html.dark) .item,
  :global([data-scheme='dark']) .item {
    --fill: 14%;
  }
  @media (prefers-contrast: more) {
    .item {
      --fill: 14%;
    }
  }
  .item {
    --bar: var(--neutral-8);
    --value: var(--text-default);
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    min-width: 0;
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
    padding-inline: var(--space-2);
    border-radius: calc(var(--radius-row) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-8) 9%, transparent);
  }
  .item--missing .track {
    background: repeating-linear-gradient(-45deg, var(--bg-active) 0 1px, transparent 1px 6px);
  }
  .fill {
    position: absolute;
    inset: 0;
    transform: translateX(max(calc((var(--ratio) - 1) * 100%), calc(2px - 100%)));
    transition: transform calc(var(--spring-glide-duration) * var(--motion-move))
      var(--spring-glide);
  }
  .fill::before {
    position: absolute;
    inset: 0;
    background: color-mix(in oklab, var(--bar) var(--fill, 28%), transparent);
    content: '';
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .tick {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 1px;
  }
  .tick--warning {
    background: color-mix(in oklab, var(--status-warning-solid) 55%, transparent);
  }
  .tick--error {
    background: color-mix(in oklab, var(--status-error-solid) 55%, transparent);
  }
  .tick--mark {
    background: var(--progress-mark);
  }
  .name {
    position: relative;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-left: var(--gap-label);
    font-size: var(--text-caption);
    line-height: 1;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .value {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-label);
    color: var(--value);
    font-weight: var(--weight-medium);
    white-space: nowrap;
    transition: color var(--fade-color) var(--curve-out);
  }
  .item--missing .value {
    color: var(--text-faint);
    font-weight: var(--weight-regular);
  }
  .alarm {
    display: flex;
  }
  @container capacity (width < 26rem) {
    .rows {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }
    .item {
      gap: var(--space-1);
    }
    .value {
      justify-content: flex-start;
      padding-left: var(--space-2);
    }
  }
  :global(html.motion-reduce) .fill {
    transition-property: none;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .fill {
      transition-property: none;
    }
  }
</style>
