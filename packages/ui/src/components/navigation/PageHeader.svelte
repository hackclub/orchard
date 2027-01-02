<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ArrowLeft, Ellipsis } from '@lucide/svelte';
  import { lift, press, shared } from '../../motion/index';
  import type { PageHeaderProps } from '../../contracts';
  import MiddleTruncate from '../shell/MiddleTruncate.svelte';
  import { flyout } from './float';
  import { hint, isTruncated } from './hint';
  import { partKey } from './part';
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
  const wraps = $derived(collapse === 'wrap');
  const folds = $derived(!wraps && (collapse ?? true));
  let more = $state<HTMLElement>();
  let open = $state(false);

  const full = (el: HTMLElement) => (isTruncated(el) ? el.textContent?.trim() : null);
</script>

{#snippet backFace(label: string)}<Icon
    icon={ArrowLeft}
    size={14}
    strokeWidth={2}
  />{label}{/snippet}

<header class={['ph', className]} class:ph--collapse={folds} class:ph--wrap={wraps}>
  {#if back?.href}
    <a class="back" href={back.href} onclick={back.onclick} {@attach lift('text')}
      >{@render backFace(back.label)}</a
    >
  {:else if back}
    <button type="button" class="back" onclick={back.onclick} {@attach lift('text')}
      >{@render backFace(back.label)}</button
    >
  {/if}
  <div class="row">
    {#if icon}<span class="icon" {@attach shared(partKey('icon', title))}>{@render icon()}</span
      >{/if}
    <h1
      class="title"
      class:title--mono={mono}
      aria-label={title}
      {@attach shared(partKey('title', title))}
    >
      <MiddleTruncate text={title} side="bottom" />
    </h1>
    {#if badge}{@render badge()}{:else if status}<span
        class="state"
        {@attach shared(partKey('status', title))}><StatusMark meta={status} /></span
      >{/if}
    <div class="spacer"></div>
    {#if actions && !wraps}
      {#if folds}
        <button
          bind:this={more}
          type="button"
          class="more"
          aria-label={collapseLabel}
          aria-expanded={open}
          popovertarget="{id}-actions"
          {@attach press('tint')}
          {@attach hint(() => (open ? null : collapseLabel), 'bottom')}
        >
          <Icon icon={Ellipsis} size={16} strokeWidth={3} />
        </button>
        <div
          id="{id}-actions"
          class="actions"
          popover="auto"
          role="group"
          aria-label={collapseLabel}
          ontoggle={(event) => (open = event.newState === 'open')}
          {@attach flyout(() => more, { side: 'bottom', align: 'end', gap: 8 })}
        >
          {@render actions()}
        </div>
      {:else}
        <div class="actions">{@render actions()}</div>
      {/if}
    {/if}
  </div>
  {#if actions && wraps}<div class="actions">{@render actions()}</div>{/if}
  {#if description}
    <p class="description" data-allow-clip {@attach hint(full, 'bottom')}>{description}</p>
  {/if}
  {#if meta}<div class="meta">{@render meta()}</div>{/if}
  {#if children}{@render children()}{/if}
</header>

<style>
  .ph {
    container: page-header / inline-size;
    display: flex;
    flex-direction: column;
    gap: var(--gap-related);
    width: 100%;
    min-width: 0;
  }
  .ph--wrap {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--gap-row);
  }
  .ph--wrap > :global(*) {
    grid-column: 1 / -1;
  }
  .ph--wrap > .row {
    grid-column: 1;
  }
  .ph--wrap > .actions {
    grid-column: 2;
    flex-wrap: wrap;
    align-self: center;
    min-width: 0;
  }
  @container page-header (max-width: 30rem) {
    .ph--wrap > .row {
      grid-column: 1 / -1;
    }
    .ph--wrap > :global(*) {
      order: 2;
    }
    .ph--wrap > .back,
    .ph--wrap > .row,
    .ph--wrap > .description,
    .ph--wrap > .meta {
      order: 0;
    }
    .ph--wrap > .actions {
      grid-column: 1 / -1;
      order: 1;
      flex-shrink: 1;
      padding-top: var(--space-2);
    }
  }
  .back {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--gap-related);
    margin-bottom: var(--gap-related);
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font: inherit;
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    text-decoration: none;
    cursor: pointer;
    transition: color var(--fade-color) var(--curve-out);
    border-radius: var(--radius-floor);
  }
  @media (hover: hover) and (pointer: fine) {
    .back:hover {
      color: var(--text-default);
    }
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
  }
  .state {
    display: inline-flex;
    flex-shrink: 0;
  }
  .icon {
    display: inline-flex;
    flex-shrink: 0;
    color: var(--text-muted);
  }
  .title {
    min-width: 0;
    margin: 0;
    color: var(--text-default);
    font-size: var(--text-title-3);
    font-weight: var(--wt-title-3);
    letter-spacing: var(--track-title-3);
    line-height: var(--lh-title-3);
    white-space: nowrap;
  }
  @container page-header (max-width: 22rem) {
    .row {
      flex-wrap: wrap;
    }
    .title {
      flex: 1 1 6rem;
      max-width: max-content;
    }
    .row > :is(.actions, .more) {
      margin-left: auto;
    }
    .spacer {
      display: none;
    }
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
    gap: var(--gap-related);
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
    width: var(--control-md);
    height: var(--control-md);
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    color: var(--text-default);
    cursor: pointer;
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .more[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  @media (pointer: coarse) {
    .back,
    .more {
      position: relative;
    }
    .back::before,
    .more::before {
      content: '';
      position: absolute;
      inset: min(0px, calc((100% - 2.75rem) / 2));
    }
  }
  @media (hover: hover) and (pointer: fine) {
    .more:hover {
      background: var(--bg-hover);
    }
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
      gap: var(--gap-touch);
      padding: var(--float-pad);
      border-radius: var(--float-r);
      corner-shape: var(--corner);
      background: var(--bg-overlay);
      box-shadow: var(--shadow-floating);
      opacity: 0;
      scale: calc(1 - 0.1 * var(--motion-move));
      translate: 0 calc(-1 * var(--grow-drop) * var(--motion-move));
      transform-origin: top right;
      transition:
        opacity var(--fade-out) var(--curve-in),
        scale calc(var(--spring-snap-exit-duration) * var(--motion-move)) var(--spring-snap-exit),
        translate calc(var(--spring-snap-exit-duration) * var(--motion-move))
          var(--spring-snap-exit),
        display var(--spring-snap-exit-duration) allow-discrete,
        overlay var(--spring-snap-exit-duration) allow-discrete;
    }
    .actions[popover]:popover-open {
      display: flex;
      opacity: 1;
      scale: 1;
      translate: 0 0;
      transition:
        opacity var(--fade-in) var(--curve-out),
        scale calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap),
        translate calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
    }
    .actions[popover][data-side='top'] {
      transform-origin: bottom right;
    }
  }
  @starting-style {
    .actions[popover]:popover-open {
      opacity: 0;
      scale: calc(1 - 0.1 * var(--motion-move));
      translate: 0 calc(-1 * var(--grow-drop) * var(--motion-move));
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
    gap: var(--gap-related);
    min-width: 0;
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
</style>
