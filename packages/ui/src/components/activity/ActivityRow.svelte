<script lang="ts">
  import type { Snippet } from 'svelte';
  import { arriveRow, departRow } from '../data/list-motion';
  import type { ActivityRowProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    tone = 'neutral',
    muted = false,
    struck = false,
    pinned = false,
    selected = false,
    class: className = '',
    time = undefined,
    tile,
    title,
    meta = undefined,
    actions = undefined,
    ...rest
  }: ActivityRowProps = $props();
</script>

{#snippet part(content: string | Snippet)}
  {#if typeof content === 'string'}<span class="ui-arow-text" {@attach tip(() => content)}
      >{content}</span
    >{:else}{@render content()}{/if}
{/snippet}

<div
  class="ui-arow motion-echo echo--{tone} {className}"
  class:ui-arow--muted={muted}
  class:ui-arow--struck={struck}
  class:ui-arow--pinned={pinned}
  class:ui-arow--selected={selected}
  role="listitem"
  aria-current={selected ? 'true' : undefined}
  {...rest}
  in:arriveRow
  out:departRow
>
  <div class="ui-arow-tile">{@render tile()}</div>
  <div class="ui-arow-main">
    <span class="ui-arow-title">{@render part(title)}</span>
    {#if meta}<span class="ui-arow-meta">{@render part(meta)}</span>{/if}
  </div>
  {#if time || actions}
    <div class="ui-arow-end">
      {#if time}<span class="ui-arow-time">{@render part(time)}</span>{/if}
      {#if actions}<div class="ui-arow-actions">{@render actions()}</div>{/if}
    </div>
  {/if}
</div>

<style>
  .ui-arow {
    --arow-inset: var(--space-2);
    display: grid;
    grid-template-columns: 1.75rem minmax(0, 1fr) auto;
    align-items: center;
    column-gap: var(--gap-row);
    min-height: 3.5rem;
    margin-inline: calc(var(--arow-inset) * -1);
    padding: var(--space-1) var(--arow-inset);
    border-radius: max(
      var(--radius-floor),
      var(--widget-r, var(--radius-card)) - var(--arow-inset)
    );
    corner-shape: var(--corner-capsule);
    transition: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .ui-arow:not(.ui-arow--pinned):hover {
      background-color: var(--bg-hover);
    }
  }
  .ui-arow--selected {
    background-color: var(--bg-active);
    box-shadow: var(--mark-edge);
  }
  @media (hover: hover) and (pointer: fine) {
    .ui-arow--selected:not(.ui-arow--pinned):hover {
      background-color: var(--bg-active);
    }
  }
  .ui-arow-tile {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
  }
  .ui-arow-main {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
  }
  .ui-arow--pinned {
    display: flex;
    flex-wrap: wrap;
  }
  .ui-arow--pinned .ui-arow-main {
    flex: 1 1 9rem;
  }
  .ui-arow--pinned .ui-arow-end {
    margin-left: auto;
  }
  .ui-arow-title {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
    height: var(--lh-body);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-default);
    white-space: nowrap;
    overflow-x: clip;
  }
  .ui-arow-title :global(button) {
    font-weight: inherit;
  }
  .ui-arow--selected .ui-arow-title {
    font-weight: var(--weight-semibold);
  }
  .ui-arow--muted .ui-arow-title {
    font-weight: var(--weight-regular);
    color: var(--text-muted);
  }
  .ui-arow--struck .ui-arow-title {
    text-decoration: line-through;
    text-decoration-color: var(--text-faint);
  }
  .ui-arow-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .ui-arow-meta {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    min-width: 0;
    height: var(--lh-callout);
    overflow-x: clip;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
  }
  .ui-arow--pinned .ui-arow-meta {
    flex-wrap: wrap;
    row-gap: 0;
    height: auto;
  }
  .ui-arow-end {
    position: relative;
    display: grid;
    justify-items: end;
    align-items: center;
  }
  .ui-arow-end > * {
    grid-area: 1 / 1;
  }
  .ui-arow-time {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    color: var(--text-faint);
    white-space: nowrap;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .ui-arow-actions {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  .ui-arow--pinned .ui-arow-actions,
  .ui-arow:has(:focus-visible) .ui-arow-actions,
  .ui-arow-actions:has(:global([aria-expanded='true'])) {
    opacity: 1;
    pointer-events: auto;
  }
  @media (hover: hover) and (pointer: fine) {
    .ui-arow:hover .ui-arow-actions {
      opacity: 1;
      pointer-events: auto;
    }
  }
  .ui-arow--pinned .ui-arow-end:has(.ui-arow-actions) .ui-arow-time,
  .ui-arow:has(:focus-visible) .ui-arow-end:has(.ui-arow-actions) .ui-arow-time,
  .ui-arow-end:has(:global([aria-expanded='true'])) .ui-arow-time {
    opacity: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .ui-arow:hover .ui-arow-end:has(.ui-arow-actions) .ui-arow-time {
      opacity: 0;
    }
  }
  @media (hover: hover) and (pointer: fine) {
    .ui-arow:not(.ui-arow--pinned, :hover, :has(:focus-visible))
      .ui-arow-time
      + .ui-arow-actions:not(:has(:global([aria-expanded='true']))) {
      position: absolute;
      right: 0;
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .ui-arow:has(.ui-arow-actions) {
      display: flex;
      flex-wrap: wrap;
    }
    .ui-arow-main {
      flex: 1 1 9rem;
    }
    .ui-arow-end {
      margin-left: auto;
    }
    .ui-arow-actions {
      opacity: 1;
      pointer-events: auto;
    }
    .ui-arow-end:has(.ui-arow-actions) .ui-arow-time {
      visibility: hidden;
    }
  }
</style>
