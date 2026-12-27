<script lang="ts">
  import { presence as enterExit } from './motion.svelte';
  import { selectingIn } from './split';
  import type { ListRowProps } from './types';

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

  const clickable = $derived(!href && !!onclick);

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
  class:row--interactive={!!href || !!onclick}
  class:row--clickable={clickable}
  class:row--pinned={pinned}
  class:row--selected={selected}
  class:row--flush={flush}
  role="listitem"
  aria-current={selected ? 'true' : undefined}
  data-hover-host={pinned ? 'pinned' : ''}
  {@attach pressable}
  in:enterExit={{ enabled: presence }}
  out:enterExit={{ enabled: presence }}
>
  {#if href}
    <a class="hit" {href} {onclick} aria-label={title} {title}></a>
  {:else if onclick}
    <button type="button" class="hit" {onclick} aria-label={title}></button>
  {/if}
  {#if leading}<div class="leading">{@render leading()}</div>{/if}
  <div class="text">
    <div class="title-line">
      <span class="title" data-allow-clip {title}>{title}</span>
      {#if titleSuffix}{@render titleSuffix()}{/if}
    </div>
    {#if subtitle}
      <div class="subtitle">
        {#if typeof subtitle === 'string'}
          <span class="subtitle-text" data-allow-clip title={subtitle}>{subtitle}</span>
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
          {#if typeof trailing === 'string'}{trailing}{:else}{@render trailing()}{/if}
        </div>
      {/if}
      {#if actions}<div class="actions">{@render actions()}</div>{/if}
    </div>
  {/if}
</div>

<style>
  .row {
    --row-pad: 1rem;
    --row-inset: var(--list-gap, 0.375rem);
    position: relative;
    isolation: isolate;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.75rem;
    min-height: 3rem;
    padding: 0.25rem var(--row-pad);
  }
  .row--flush {
    --row-pad: 0rem;
    --row-inset: -0.5rem;
  }
  .row:not(:first-child)::before {
    content: '';
    position: absolute;
    top: 0;
    right: var(--row-pad);
    left: var(--row-pad);
    height: 1px;
    background: var(--border-default);
    pointer-events: none;
    transition: opacity var(--dur-fast) ease;
  }
  .row::after {
    content: '';
    position: absolute;
    inset: 0.125rem var(--row-inset);
    z-index: -1;
    border-radius: calc(
      (var(--list-r, var(--radius-card)) - var(--list-gap, 0.375rem)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: var(--bg-hover);
    opacity: 0;
    pointer-events: none;
    transition: opacity var(--dur-fast) ease;
  }
  .row--interactive:hover::after,
  .row--interactive:has(.hit:focus-visible)::after,
  .row--selected::after {
    opacity: 1;
  }
  .row--selected::after,
  .row--interactive:has(.hit:active)::after,
  .row--clickable:active::after {
    background: var(--bg-active);
  }
  .row--interactive:hover::before,
  .row--interactive:hover + :global(.row)::before,
  .row--interactive:has(.hit:focus-visible)::before,
  .row--interactive:has(.hit:focus-visible) + :global(.row)::before,
  .row--selected::before,
  .row--selected + :global(.row)::before {
    opacity: 0;
  }
  .hit {
    position: absolute;
    inset: 0.125rem var(--row-inset);
    z-index: 0;
    padding: 0;
    border: none;
    border-radius: calc(
      (var(--list-r, var(--radius-card)) - var(--list-gap, 0.375rem)) * var(--corner-scale)
    );
    corner-shape: var(--corner);
    background: none;
    cursor: pointer;
  }
  .hit:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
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
  .row--interactive:not(.row--clickable) :is(.leading, .text, .end) {
    pointer-events: none;
  }
  .leading,
  .trailing,
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
  .title-line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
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
    gap: 0.375rem;
    min-width: 0;
    overflow-x: clip;
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    white-space: nowrap;
  }
  .end {
    display: grid;
    flex-shrink: 0;
    align-items: center;
    justify-items: end;
  }
  .end > * {
    grid-area: 1 / 1;
  }
  .trailing {
    color: var(--text-muted);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    white-space: nowrap;
    transition: opacity var(--dur-fast) ease;
  }
  .actions {
    z-index: 1;
    margin-right: calc((var(--row-inset) + 0.5rem - var(--row-pad)));
    opacity: 0;
    transition: opacity var(--dur-fast) ease;
  }
  .row--flush .actions {
    margin-right: 0;
  }
  .actions:has(:global([data-hover-actions])) {
    opacity: 1;
  }
  .row:hover .actions,
  .row:has(:focus-visible) .actions,
  .row--pinned .actions,
  .actions:has(:global([aria-expanded='true'])) {
    opacity: 1;
    pointer-events: auto;
  }
  .row:not(.row--pinned):is(:hover, :has(:focus-visible), :has(:global([aria-expanded='true'])))
    .end:has(.actions)
    .trailing {
    opacity: 0;
  }
  .row--pinned .end {
    display: flex;
    gap: 0.5rem;
  }
  @media (hover: none) {
    .end {
      display: flex;
      gap: 0.5rem;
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
