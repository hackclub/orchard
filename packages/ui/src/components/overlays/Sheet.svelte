<script lang="ts">
  import { untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import type { SheetProps } from '../../contracts';
  import './overlays.css';
  import Glyph from './Glyph.svelte';
  import { dragToClose } from './drag';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { scrollStop } from './scroll';
  import { tip } from './tip.svelte';

  let {
    open = $bindable(false),
    title = undefined,
    description = undefined,
    size = 'md',
    side = 'right',
    dismissable = true,
    onclose = undefined,
    header = undefined,
    children,
    footer = undefined,
    class: className = ''
  }: SheetProps = $props();

  const uid = $props.id();
  const narrow = new MediaQuery('width < 48rem');

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let rendered = $state(false);

  const docked = $derived(side === 'bottom' || narrow.current);

  const drag = dragToClose({
    panel: () => dialogEl,
    enabled: () => docked && dismissable && open,
    close: requestClose
  });

  $effect(() => {
    if (!open) return;
    rendered = true;
    untrack(drag.reopen);
  });

  function focusField(el: HTMLElement) {
    const field = el.querySelector<HTMLElement>(
      '[data-sheet-body] :is(input, textarea, select, [contenteditable]):not(:disabled)'
    );
    (field ?? el)?.focus({ preventScroll: true });
  }

  function requestClose() {
    if (!open) return;
    open = false;
    onclose?.();
  }

  function dismiss() {
    if (dismissable) requestClose();
  }
</script>

{#if rendered}
  <dialog
    bind:this={dialogEl}
    tabindex="-1"
    class="sheet ui-layer ui-grow sheet--{size} sheet--{side} {className}"
    class:sheet--closing={!open}
    class:sheet--docked={docked}
    aria-labelledby={title ? `${uid}-title` : undefined}
    aria-describedby={description ? `${uid}-desc` : undefined}
    onclick={(e) => {
      if (e.target === dialogEl) dismiss();
    }}
    onkeydown={(e) => {
      modalKeys(e, dialogEl, dismiss);
    }}
    oncancel={(e) => {
      if (e.target !== dialogEl) return;
      e.preventDefault();
      dismiss();
    }}
    onclose={(e) => {
      if (e.target !== dialogEl || dialogEl?.open) return;
      requestClose();
    }}
    {@attach modalLayer({
      open: () => open,
      onClosed: () => (rendered = false),
      land: focusField,
      kind: 'sheet',
      edge: () => (docked ? 'bottom' : undefined)
    })}
  >
    <div class="panel">
      <header class="head" {@attach drag.attach}>
        {#if docked && dismissable}<span class="grip" aria-hidden="true"></span>{/if}
        <div class="title-row">
          {#if header}
            <div class="custom">{@render header()}</div>
          {:else if title}
            <h2 class="title" id="{uid}-title">{title}</h2>
          {/if}
          <button
            type="button"
            class="close"
            aria-label="Close"
            {@attach tip('Close')}
            onclick={requestClose}
          >
            <Glyph name="close" />
          </button>
        </div>
        {#if description}<p class="desc" id="{uid}-desc">{description}</p>{/if}
      </header>
      <div class="body ui-scroll-body" data-sheet-body {@attach scrollStop}>
        {@render children()}
      </div>
      {#if footer}
        <footer class="foot">{@render footer()}</footer>
      {/if}
    </div>
  </dialog>
{/if}

<style>
  .sheet {
    --sheet-pad: var(--space-5);
    --sheet-edge: var(--space-2);
    --sheet-r: calc(var(--radius-sheet) * var(--corner-scale));
    --layer-scrim: color-mix(in oklab, var(--scrim) 55%, transparent);
    position: fixed;
    inset: var(--sheet-edge) var(--sheet-edge) var(--sheet-edge) auto;
    width: min(calc(100vw - var(--sheet-edge) * 2), 28rem);
    height: auto;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: none;
    border-radius: var(--sheet-r);
    corner-shape: var(--corner);
    background: var(--bg-raised);
    color: var(--text-default);
    box-shadow: var(--shadow-overlay);
    overflow: hidden;
  }
  :global(:root.dark) .sheet,
  :global([data-scheme='dark']) .sheet {
    --layer-scrim: color-mix(in oklab, var(--scrim) 75%, transparent);
  }
  .sheet:not([open], [data-open]) {
    display: none;
  }
  .sheet:global([data-dragged]) {
    translate: 0 0 !important;
    user-select: none;
    -webkit-user-select: none;
  }
  .sheet--sm {
    width: min(calc(100vw - var(--sheet-edge) * 2), 24rem);
  }
  .sheet--lg {
    width: min(calc(100vw - var(--sheet-edge) * 2), 36rem);
  }
  .sheet--left {
    inset: var(--sheet-edge) auto var(--sheet-edge) var(--sheet-edge);
  }
  .sheet--bottom {
    inset: auto var(--sheet-edge) var(--sheet-edge);
    width: auto;
    max-width: 40rem;
    max-height: min(calc(var(--vv-height, 100dvh) - var(--space-12)), 48rem);
    margin-inline: auto;
  }
  .sheet--docked .panel {
    max-height: inherit;
  }
  @media (width < 48rem) {
    .sheet {
      inset: auto 0 var(--vv-bottom, 0px);
      width: auto;
      max-width: none;
      max-height: calc(var(--vv-height, 100dvh) - var(--space-12));
      margin: 0;
      border-radius: var(--sheet-r) var(--sheet-r) 0 0;
    }
    .panel {
      padding-bottom: env(safe-area-inset-bottom);
    }
  }
  .sheet:focus {
    outline: none;
  }
  .sheet[data-cramped] {
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .sheet[data-cramped] .panel {
    height: auto;
    max-height: none;
  }
  .sheet[data-cramped] .body {
    flex: none;
    overflow: visible;
  }
  .panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .head {
    position: relative;
    flex-shrink: 0;
    padding: var(--space-2) var(--space-2) var(--space-4) var(--sheet-pad);
  }
  .sheet--docked .head {
    padding-top: var(--space-4);
    touch-action: none;
  }
  .grip {
    position: absolute;
    inset: var(--space-2) 0 auto;
    width: var(--space-10);
    height: var(--space-1);
    margin-inline: auto;
    border-radius: var(--radius-pill);
    background: color-mix(in oklab, var(--ink) 22%, transparent);
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: var(--gap-row);
    min-width: 0;
    min-height: var(--control-md);
  }
  .custom {
    flex: 1;
    min-width: 0;
  }
  .title {
    flex: 1;
    min-width: 0;
    margin: 0;
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
    color: var(--text-default);
    overflow-wrap: anywhere;
    text-box: trim-both cap alphabetic;
  }
  .desc {
    margin: calc(var(--space-1) * 1.5) 0 0;
    padding-right: var(--space-3);
    font-size: var(--text-callout);
    line-height: var(--lh-body);
    color: var(--text-muted);
    overflow-wrap: anywhere;
    text-wrap: pretty;
  }
  .close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: var(--control-md);
    height: var(--control-md);
    margin-left: auto;
    border: none;
    border-radius: calc((var(--radius-sheet) - var(--space-2)) * var(--corner-scale));
    corner-shape: var(--corner);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out),
      scale calc(var(--spring-press-duration) * var(--motion-move)) var(--spring-press);
  }
  @media (hover: hover) and (pointer: fine) {
    .close:hover {
      background: color-mix(in oklab, var(--ink) calc(var(--wash-hover) * 100%), transparent);
      color: var(--text-default);
    }
  }
  .close:active {
    background: color-mix(in oklab, var(--ink) calc(var(--wash-press) * 100%), transparent);
    scale: calc(1 - 0.04 * var(--motion-move));
  }
  .close:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: 0;
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    padding: var(--space-1) var(--sheet-pad) var(--space-6);
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .foot {
    display: flex;
    flex-shrink: 0;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: var(--gap-related);
    padding: var(--space-3) var(--sheet-pad);
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  @media (width < 48rem) {
    .foot > :global(:is(button, a)) {
      flex: 1 1 0;
      min-width: max-content;
    }
  }
</style>
