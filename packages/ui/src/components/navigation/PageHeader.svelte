<script lang="ts">
  import { ui } from '../../config.svelte';
  import type { PageHeaderProps } from '../../contracts';
  import { flyout } from './float';
  import Glyph from './Glyph.svelte';
  import { hint, isTruncated } from './hint';
  import StatusMark from './StatusMark.svelte';

  let {
    back,
    icon,
    title,
    mono = false,
    status,
    badge,
    description,
    meta,
    actions,
    collapse,
    collapseLabel = 'Actions',
    children,
    class: className
  }: PageHeaderProps = $props();

  const id = $props.id();
  const folds = $derived(collapse ?? true);
  let more = $state<HTMLElement>();
  let open = $state(false);

  const full = (el: HTMLElement) => (ui.refined && isTruncated(el) ? el.textContent?.trim() : null);
</script>

{#snippet backFace(label: string)}<Glyph name="arrow-left" size={14} />{label}{/snippet}

<header class={['ph', className]} class:ph--collapse={folds}>
  {#if back?.href}
    <a class="back" href={back.href} onclick={back.onclick}>{@render backFace(back.label)}</a>
  {:else if back}
    <button type="button" class="back" onclick={back.onclick}>{@render backFace(back.label)}</button
    >
  {/if}
  <div class="row">
    {#if icon}<span class="icon">{@render icon()}</span>{/if}
    <h1 class="title" class:title--mono={mono} data-allow-clip {@attach hint(full, 'bottom')}>
      {title}
    </h1>
    {#if badge}{@render badge()}{:else if status}<StatusMark meta={status} />{/if}
    <div class="spacer"></div>
    {#if actions}
      {#if folds}
        <button
          bind:this={more}
          type="button"
          class="more"
          aria-label={collapseLabel}
          aria-expanded={open}
          popovertarget="{id}-actions"
          {@attach hint(() => (open ? null : collapseLabel), 'bottom')}
        >
          <Glyph name="ellipsis" size={20} strokeWidth={3} />
        </button>
        <div
          id="{id}-actions"
          class="actions"
          popover="auto"
          role="group"
          aria-label={collapseLabel}
          ontoggle={(event) => (open = event.newState === 'open')}
          {@attach flyout(() => more, { side: 'bottom', align: 'end' })}
        >
          {@render actions()}
        </div>
      {:else}
        <div class="actions">{@render actions()}</div>
      {/if}
    {/if}
  </div>
  {#if description}
    <p class="description" data-allow-clip {@attach hint(full, 'bottom')}>{description}</p>
  {/if}
  {#if meta}<div class="meta">{@render meta()}</div>{/if}
  {#if children}{@render children()}{/if}
</header>

<style>
  .ph {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }
  .ph--collapse {
    container: page-header / inline-size;
  }
  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    text-decoration: none;
    cursor: pointer;
    transition: color var(--dur-fast) ease;
  }
  .back:hover {
    color: var(--text-default);
  }
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
  }
  .icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .title {
    min-width: 0;
    margin: 0;
    overflow: hidden;
    color: var(--text-default);
    font-size: var(--text-title-3);
    font-weight: 700;
    letter-spacing: -0.01em;
    line-height: var(--lh-title-3);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title--mono {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
    font-size: var(--text-headline);
    line-height: var(--lh-headline);
  }
  .spacer {
    flex: 1;
  }
  .actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: 0.5rem;
  }
  .actions[popover] {
    position: static;
    inset: auto;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    overflow: visible;
    border: none;
    background: none;
    color: inherit;
  }
  .more {
    display: none;
    flex-shrink: 0;
    place-items: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-default);
    cursor: pointer;
    transition: background-color var(--dur-fast) ease;
  }
  .more:hover,
  .more[aria-expanded='true'] {
    background: color-mix(in oklab, var(--neutral-10) 11%, transparent);
  }
  @container page-header (max-width: 30rem) {
    .more:has(+ .actions > :global(*)) {
      display: grid;
    }
    .actions[popover] {
      display: none;
      position: fixed;
      flex-direction: column;
      align-items: stretch;
      min-width: 12rem;
      max-width: calc(100vw - 1rem);
      padding: var(--float-pad);
      border-radius: var(--float-r);
      corner-shape: var(--corner);
      background: var(--bg-overlay);
      box-shadow: var(--shadow-floating);
      opacity: 0;
      transition: opacity var(--fade-in) var(--curve-out);
    }
    .actions[popover]:popover-open {
      display: flex;
      opacity: 1;
    }
  }
  @starting-style {
    .actions[popover]:popover-open {
      opacity: 0;
    }
  }
  .description {
    margin: 0;
    overflow: hidden;
    color: var(--text-muted);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
  :global(:where(html.ui-refined)) .ph {
    gap: 0.375rem;
    width: 100%;
    min-width: 0;
  }
  :global(:where(html.ui-refined)) .back {
    border-radius: var(--radius-floor);
  }
  :global(:where(html.ui-refined)) .row {
    min-height: 2.25rem;
  }
  :global(:where(html.ui-refined)) .title:not(.title--mono) {
    font-size: var(--text-title-2);
    line-height: var(--lh-title-2);
  }
  :global(:where(html.ui-refined)) .title {
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
  }
</style>
