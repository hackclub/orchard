<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { tip } from '../overlays/tip.svelte';
  import { TriangleAlert } from '@lucide/svelte';
  import { reflow } from '../../motion/index';
  import NumberRoll from '../content/NumberRoll.svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { fade } from '../content/flow';
  import { swap } from '../content/swap.svelte';
  import { capacityText, capacityTone, capacityWord } from './capacity';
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
        return { ...item, ratio: null, tone: 'neutral' as const, amount: missing, spoken: missing };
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

<ul class="capacity {className}" aria-label={label} {@attach reflow()}>
  {#each rows as row (row.id)}
    <li class="item item--{row.tone}" in:arriveRow out:departRow>
      <span class="head">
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
        <span class="amount" {@attach tip(() => row.spoken)} {@attach swap(() => row.amount)}
          >{row.amount}</span
        >
        {#if row.ratio !== null}
          <span class="share">
            {#if row.tone !== 'neutral'}
              <span class="alarm" in:fade out:fade
                ><Icon
                  icon={TriangleAlert}
                  text="footnote"
                  aria-label={capacityWord(row.ratio, row.tone)}
                /></span
              >
            {/if}
            <NumberRoll value="{Math.round(row.ratio * 100)}%" />
          </span>
        {/if}
      </span>
      <ProgressTrack
        value={row.ratio ?? 0}
        tone={row.tone === 'neutral' ? 'success' : row.tone}
        marker={row.ratio === null ? undefined : marker}
      />
    </li>
  {/each}
</ul>

<style>
  .capacity {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-4);
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    list-style: none;
  }
  .item {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--gap-label);
    min-width: 0;
  }
  .item--warning {
    --alarm: var(--progress-warning);
  }
  .item--error {
    --alarm: var(--progress-error);
  }
  .head {
    position: relative;
    display: flex;
    align-items: baseline;
    flex-wrap: wrap;
    gap: var(--space-1) var(--gap-row);
    min-width: 0;
  }
  .name {
    flex: 1 1 8rem;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-default);
    font-weight: var(--weight-medium);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    margin-left: var(--space-2);
    color: color-mix(in oklab, var(--text-muted) 40%, var(--text-default));
    font-size: var(--text-caption);
    font-weight: var(--weight-regular);
  }
  .amount {
    flex-shrink: 0;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    --rond: var(--rond-data);
  }
  .share {
    display: flex;
    flex-shrink: 0;
    align-items: baseline;
    justify-content: flex-end;
    gap: var(--space-1);
    min-width: 3.75rem;
    color: var(--text-default);
    font-weight: var(--weight-semibold);
  }
  .alarm {
    display: flex;
    align-self: center;
    color: var(--alarm);
    transition: color var(--fade-color) var(--curve-out);
  }
</style>
