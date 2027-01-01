<script lang="ts">
  import { arrive, depart, lift, reflow, resize } from '../../motion/index';
  import StatusDot from '../content/StatusDot.svelte';
  import ProgressTrack from '../content/ProgressTrack.svelte';
  import { swap } from './motion.svelte';
  import type { StatusKind } from '../../contracts';
  import type { CheckListProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let { items, label }: CheckListProps = $props();

  const toneOf = (kind: StatusKind) => (kind === 'warning' || kind === 'error' ? kind : 'neutral');
  const metered = $derived(items.some((i) => i.ratio != null));
</script>

<ul
  class="checks"
  class:checks--metered={metered}
  aria-label={label}
  {@attach reflow()}
  {@attach resize()}
>
  {#each items as item (item.id)}
    {@const ratio = item.ratio == null ? null : Math.min(1, Math.max(0, item.ratio))}
    <li class="check check--{item.meta.kind}" in:arrive out:depart>
      <svelte:element
        this={item.href ? 'a' : 'div'}
        class="row"
        class:row--link={!!item.href}
        href={item.href}
        {@attach item.href ? lift('row') : undefined}
      >
        <span class="dot"><StatusDot meta={item.meta} label={item.meta.label} /></span>
        <span class="text" class:text--wide={metered && item.ratio === undefined}>
          <span class="label" data-allow-clip {@attach tip(() => item.label)}>{item.label}</span>
          {#if item.detail}<span class="detail" data-allow-clip {@attach tip(() => item.detail)}
              >{item.detail}</span
            >{/if}
        </span>
        {#if metered}
          {#if item.ratio !== undefined}
            <span class="meter" aria-hidden="true">
              <ProgressTrack value={ratio ?? 0} tone={toneOf(item.meta.kind)} />
            </span>
          {/if}
        {/if}
        {#if item.value}<span class="value" {@attach swap(() => item.value)}>{item.value}</span
          >{/if}
      </svelte:element>
    </li>
  {/each}
</ul>

<style>
  .checks {
    display: flex;
    flex-direction: column;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .check {
    position: relative;
  }
  .check + .check::before {
    content: '';
    position: absolute;
    top: 0;
    inset-inline: calc(var(--section-pad, var(--panel-pad, 0px)) * -1);
    height: 1px;
    background: var(--border-default);
    pointer-events: none;
  }
  .row {
    display: grid;
    grid-template-columns: 1rem minmax(0, 1fr) auto;
    align-items: center;
    column-gap: var(--gap-row);
    min-height: calc(var(--row-list) - var(--space-1) * 2);
    margin: var(--space-1) calc(var(--space-2) * -1);
    padding-inline: var(--space-2);
    border-radius: var(--radius-row);
    corner-shape: var(--corner-capsule);
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-decoration: none;
  }
  .checks--metered .row {
    grid-template-columns: 1rem minmax(0, 1fr) 3.5rem minmax(6.5rem, auto);
  }
  .dot {
    display: grid;
    place-items: center;
  }
  .text--wide {
    grid-column: 2 / span 2;
  }
  .text {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--gap-control);
    min-width: 0;
    max-height: var(--lh-body);
    overflow-y: clip;
  }
  .label {
    flex-shrink: 0;
    max-width: 100%;
    min-width: 0;
    overflow-x: clip;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
  .detail {
    flex: 1 1 6rem;
    max-width: max-content;
    min-width: 0;
    overflow-x: clip;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--text-footnote);
    color: var(--text-muted);
  }
  .value {
    justify-self: end;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
  }
  .check--warning .value {
    color: var(--status-warning);
  }
  .check--error .value {
    color: var(--status-error);
    font-weight: var(--weight-semibold);
  }
  @media (max-width: 30rem) {
    .checks--metered .row {
      grid-template-columns: 1rem minmax(0, 1fr) auto;
    }
    .checks--metered .meter {
      display: none;
    }
    .text--wide {
      grid-column: 2;
    }
  }
</style>
