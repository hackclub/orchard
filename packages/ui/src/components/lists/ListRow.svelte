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
  @property --row-outer {
    syntax: '<length>';
    inherits: true;
    initial-value: 0px;
  }
  .row {
    --row-pad: var(--card-pad);
    --row-inset: var(--list-gap, var(--space-1));
    --row-outer: var(--list-r, var(--section-r, var(--radius-card)));
    position: relative;
    display: flex;
    flex-shrink: 0;
    min-height: var(--row-list);
    padding: var(--space-1) var(--row-inset);
  }
  .row--tall,
  .row:has(.trailing :global(:is(button, input, select))) {
    min-height: var(--row-list-lg);
  }
  .row--flush {
    --row-pad: 0rem;
    --row-inset: calc(var(--space-2) * -1);
    --row-outer: calc(var(--radius-control) + var(--space-1));
    padding-inline: 0;
    --row-line: var(--space-2);
    margin-inline: var(--row-inset);
  }
  .face {
    position: relative;
    isolation: isolate;
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    padding-inline: calc(var(--row-pad) - var(--row-inset));
    border-radius: calc(
      max(var(--radius-floor), var(--row-outer) - var(--space-1)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
  }
  .row--interactive > .face::after {
    inset: calc(var(--space-1) * -1);
    opacity: 0;
    pointer-events: auto;
  }
  .face:has(> .hit:focus-visible) {
    --_rise: var(--lift-rise);
    --_wash: calc(var(--lift-wash) / var(--wash-press));
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .row--clickable > .face:active:not(:has(.end :active)),
  .face:has(> .hit:active) {
    --_scale: var(--press-scale);
    --_rise: 0px;
    --_wash: 1;
    --_time: var(--spring-press-duration);
    --_curve: var(--spring-press);
  }
  :global([data-group='plate']) .face {
    --lift-wash: 0;
  }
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
  .content {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    gap: var(--gap-row);
    min-width: 0;
  }
  .row::before {
    content: '';
    position: absolute;
    top: 0;
    inset-inline: var(--row-line, 0px);
    height: 1px;
    background: var(--border-default);
    opacity: 0;
    pointer-events: none;
  }
  .row:not(
      :first-child,
      :global([data-group-plate]) + :global(*),
      :global([data-selection]) + :global(*)
    )::before {
    opacity: 1;
  }
  .row--interactive:has(.hit:focus-visible)::before,
  .row--interactive:has(.hit:focus-visible) + :global(.row::before),
  .row.row--selected::before,
  .row--selected + :global(.row::before) {
    opacity: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .row--interactive:hover::before,
    .row--interactive:hover + :global(.row::before) {
      opacity: 0;
    }
  }
  .hit {
    position: absolute;
    inset: calc(var(--space-1) * -1);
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
  }
  .title-line {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
  }
  .title,
  .subtitle-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    color: var(--text-default);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
  }
  .subtitle {
    display: flex;
    align-items: center;
    gap: var(--gap-hint);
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
    margin-right: calc((var(--row-pad) - var(--space-3)) * -1);
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  .row--flush .actions {
    margin-right: 0;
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
    flex-basis: 9rem;
  }
  .row--pinned .end {
    display: flex;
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
