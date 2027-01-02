<script lang="ts">
  import { shared } from '../../motion/index';
  import { rowIn, rowOut } from './motion.svelte';
  import { selectingIn } from './split';
  import type { ListRowProps } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    title,
    subtitle = undefined,
    href = undefined,
    onclick = undefined,
    leading = undefined,
    titleSuffix = undefined,
    trailing = undefined,
    actions = undefined,
    selected = false,
    pinned = false,
    flush = false,
    presence = false
  }: ListRowProps = $props();

  let name = $state<HTMLElement>();

  const fullTitle = tip(() => title, { visible: () => name });
  const clickable = $derived(!href && !!onclick);
  const interactive = $derived(!!href || !!onclick);

  function pressable(row: HTMLElement) {
    if (!clickable) return;
    const press = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('a, button, input, select, textarea, label, [role^="menuitem"]')) return;
      if (!selectingIn(row)) onclick?.(event);
    };
    row.addEventListener('click', press);
    return () => row.removeEventListener('click', press);
  }
</script>

<div
  class="row"
  class:row--interactive={interactive}
  class:row--clickable={clickable}
  class:row--pinned={pinned}
  class:row--selected={selected}
  class:row--flush={flush}
  class:row--tall={!!subtitle}
  role="listitem"
  aria-current={selected ? 'true' : undefined}
  data-hover-host={pinned ? 'pinned' : ''}
  {@attach pressable}
  in:rowIn={{ fold: presence }}
  out:rowOut={{ fold: presence }}
>
  <div
    class="face"
    data-row-face={interactive ? 'target' : ''}
    data-lift={interactive ? 'row' : undefined}
  >
    {#if href}
      <a class="hit" {href} {onclick} aria-label={title} {@attach fullTitle}></a>
    {:else if onclick}
      <button type="button" class="hit" {onclick} aria-label={title} {@attach fullTitle}></button>
    {/if}
    {#if leading}
      <div class="leading" {@attach href ? shared(`icon:${href}`) : undefined}>
        {@render leading()}
      </div>
    {/if}
    <div class="content">
      <div class="text">
        <div class="title-line">
          <span
            bind:this={name}
            class="title"
            data-allow-clip
            {@attach tip(() => title)}
            {@attach href ? shared(`title:${href}`) : undefined}>{title}</span
          >
          {#if titleSuffix}{@render titleSuffix()}{/if}
        </div>
        {#if subtitle}
          <div class="subtitle">
            {#if typeof subtitle === 'string'}
              <span class="subtitle-text" data-allow-clip {@attach tip(() => subtitle)}
                >{subtitle}</span
              >
            {:else}
              {@render subtitle()}
            {/if}
          </div>
        {/if}
      </div>
      {#if trailing || actions}
        <div class="end">
          {#if trailing}
            <div class="trailing">
              {#if typeof trailing === 'string'}
                <span class="fact" data-allow-clip {@attach tip(() => trailing)}>{trailing}</span>
              {:else}
                {@render trailing()}
              {/if}
            </div>
          {/if}
          {#if actions}<div class="actions">{@render actions()}</div>{/if}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .row {
    position: relative;
    display: flex;
    flex-shrink: 0;
    min-height: var(--row-list);
  }
  .row:not(
    :first-child,
    :global([data-group-plate]) + :global(*),
    :global([data-selection]) + :global(*)
  ) {
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  .face {
    position: relative;
    isolation: isolate;
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    padding: calc(var(--space-1) * 2.5) var(--space-4);
    border-radius: var(--row-top, var(--row-r, 0)) var(--row-top, var(--row-r, 0))
      var(--row-bottom, var(--row-r, 0)) var(--row-bottom, var(--row-r, 0));
    corner-shape: var(--corner);
  }
  .row--flush > .face {
    margin-inline: calc(var(--space-2) * -1);
    padding: var(--space-3) var(--space-2);
    border-radius: var(--radius-row);
  }
  .row--interactive > .face {
    --lift-wash: var(--wash-press);
  }
  .row--interactive > .face::before {
    background: var(--bg-hover);
  }
  .row--interactive > .face::after {
    opacity: 0;
    pointer-events: auto;
  }
  .face:has(> .hit:focus-visible) {
    --_wash: 1;
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .row--clickable > .face:active:not(:has(.end :active)),
  .face:has(> .hit:active) {
    --_scale: var(--press-scale);
    --_wash: 1;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  :global([data-group='plate']) .row--interactive > .face {
    --lift-wash: 0;
  }
  :global([data-group='plate']) .face:has(> .hit:focus-visible),
  :global([data-group='plate']) .row--clickable > .face:active:not(:has(.end :active)),
  :global([data-group='plate']) .face:has(> .hit:active) {
    --_wash: 0;
  }
  .row--selected > .face {
    background: var(--bg-active);
    box-shadow: var(--mark-edge);
  }
  :global([data-marked]) > .row--selected > .face {
    background: none;
    box-shadow: none;
  }
  .row--selected .title {
    font-weight: var(--weight-semibold);
  }
  .content {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    gap: var(--gap-row);
    min-width: 0;
  }
  .hit {
    position: absolute;
    inset: 0;
    z-index: 0;
    padding: 0;
    border: none;
    background: none;
    outline: none;
    cursor: pointer;
  }
  .row--clickable {
    cursor: pointer;
  }
  .row--clickable .hit {
    pointer-events: none;
  }
  .leading,
  .text,
  .end {
    position: relative;
    min-width: 0;
  }
  .row--interactive:not(.row--clickable) :is(.leading, .content) {
    pointer-events: none;
  }
  .leading,
  .trailing,
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-related);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: calc(var(--space-1) / 2);
  }
  .title-line {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--gap-related);
    min-width: 0;
    max-height: var(--lh-body);
    overflow-y: clip;
  }
  .title,
  .subtitle-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    flex: 1 1 6rem;
    max-width: max-content;
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .subtitle {
    display: flex;
    align-items: center;
    gap: var(--gap-control-sm);
    min-width: 0;
    overflow-x: clip;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    white-space: nowrap;
  }
  .subtitle > :global(:only-child) {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .end {
    display: grid;
    flex-shrink: 0;
    align-items: center;
    justify-items: end;
  }
  .end:has(.fact) {
    grid-template-columns: minmax(0, auto);
    flex-shrink: 1;
    max-width: 60%;
  }
  .fact {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .end > * {
    grid-area: 1 / 1;
  }
  .trailing {
    max-width: 100%;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .actions {
    z-index: 1;
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .actions:has(:global([data-hover-actions])) {
    opacity: 1;
  }
  .row:has(:focus-visible) .actions,
  .row--pinned .actions,
  .actions:has(:global([aria-expanded='true'])) {
    opacity: 1;
    pointer-events: auto;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .row:hover .actions {
      opacity: 1;
      pointer-events: auto;
      transition: opacity var(--fade-in) var(--curve-out);
    }
  }
  .row:not(.row--pinned):is(:has(:focus-visible), :has(:global([aria-expanded='true'])))
    .end:has(.actions)
    .trailing {
    opacity: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .row:not(.row--pinned):is(:hover) .end:has(.actions) .trailing {
      opacity: 0;
    }
  }
  .row--pinned .content {
    flex-wrap: wrap;
    align-content: center;
    row-gap: var(--space-1);
  }
  .row--pinned .text {
    flex: 1 1 12rem;
  }
  .row--pinned .end {
    display: flex;
    flex-shrink: 1;
    min-width: 0;
    gap: var(--gap-related);
    max-width: 100%;
  }
  .row--pinned .actions {
    flex-shrink: 1;
    min-width: 0;
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .end {
      display: flex;
      gap: var(--gap-related);
    }
    .actions {
      opacity: 1;
      pointer-events: auto;
    }
    .row:not(.row--pinned) .end:has(.actions) .trailing {
      opacity: 1;
    }
  }
</style>
