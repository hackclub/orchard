<script lang="ts">
  import { ui } from '../../config.svelte';
  import type { SheetProps } from '../../contracts';
  import './overlays.css';
  import Glyph from './Glyph.svelte';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { motionLevel, type Pose } from './motion.svelte';
  import { scrollStop } from './scroll';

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

  const GAP = 40;
  const uid = $props.id();

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let rendered = $state(false);

  $effect(() => {
    if (open) rendered = true;
  });

  function focusField(el: HTMLElement) {
    const field = el.querySelector<HTMLElement>(
      '[data-sheet-body] :is(input, textarea, select, [contenteditable]):not(:disabled)'
    );
    (field ?? (ui.refined ? el : null))?.focus({ preventScroll: true });
  }

  function away(el: HTMLElement): Pose {
    const opacity = motionLevel() === 'reduced' ? 0 : 1;
    if (side === 'bottom') return { opacity, y: el.offsetHeight + GAP };
    const x = el.offsetWidth + GAP;
    return { opacity, x: side === 'left' ? -x : x };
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
    class="sheet sheet--{size} sheet--{side} {className}"
    class:sheet--closing={!open}
    aria-labelledby={title ? `${uid}-title` : undefined}
    aria-describedby={description ? `${uid}-desc` : undefined}
    onclick={(e) => {
      if (e.target === dialogEl) dismiss();
    }}
    onkeydown={(e) => {
      if (ui.refined) modalKeys(e, dialogEl, dismiss);
    }}
    oncancel={(e) => {
      if (e.target !== dialogEl) return;
      e.preventDefault();
      dismiss();
    }}
    onclose={(e) => {
      if (e.target !== dialogEl) return;
      requestClose();
      rendered = false;
    }}
    {@attach modalLayer({
      closing: () => !open,
      onClosed: () => (rendered = false),
      land: focusField,
      from: away,
      enter: 'snap',
      leave: 'settle',
      hold: () => ui.refined
    })}
  >
    <div class="panel">
      <header class="head">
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
            title={ui.refined ? 'Close' : undefined}
            onclick={requestClose}
          >
            <Glyph name="close" />
          </button>
        </div>
        {#if description}<p class="desc" id="{uid}-desc">{description}</p>{/if}
      </header>
      <div
        class="body ui-scroll-body"
        data-sheet-body
        {@attach ui.refined ? scrollStop : undefined}
      >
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
    position: fixed;
    inset: 0.5rem 0.5rem 0.5rem auto;
    width: min(calc(100vw - 1rem), 28rem);
    height: auto;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    color: var(--text-default);
    box-shadow: var(--shadow-overlay);
    overflow: hidden;
  }
  .sheet--sm {
    width: min(calc(100vw - 1rem), 24rem);
  }
  .sheet--lg {
    width: min(calc(100vw - 1rem), 36rem);
  }
  .sheet--left {
    inset: 0.5rem auto 0.5rem 0.5rem;
  }
  .sheet--bottom {
    inset: auto 0.5rem 0.5rem;
    width: auto;
    max-width: 40rem;
    max-height: min(85dvh, 48rem);
    margin-inline: auto;
  }
  .sheet--bottom .panel {
    max-height: inherit;
  }
  .sheet::backdrop {
    background: color-mix(in oklab, black 22%, transparent);
    opacity: 1;
    transition: opacity var(--fade-long) var(--curve-out);
  }
  :global(:root.dark) .sheet::backdrop {
    background: color-mix(in oklab, black 45%, transparent);
  }
  @starting-style {
    .sheet[open]::backdrop {
      opacity: 0;
    }
  }
  .sheet--closing::backdrop {
    opacity: 0;
    transition: opacity var(--fade-long) var(--curve-in);
  }
  .sheet:focus {
    outline: none;
  }
  .panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
  }
  .head {
    flex-shrink: 0;
    padding: 0.5rem 0.5rem 1rem 1.25rem;
  }
  .title-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2rem;
  }
  .custom {
    flex: 1;
    min-width: 0;
  }
  .title {
    flex: 1;
    min-width: 0;
    font-size: var(--text-title-3);
    line-height: var(--lh-title-3);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-title);
    color: var(--text-default);
    text-box: trim-both cap alphabetic;
  }
  .desc {
    margin-top: 0.375rem;
    padding-right: 0.75rem;
    font-size: var(--text-callout);
    line-height: 1.25rem;
    color: var(--text-muted);
    text-wrap: pretty;
  }
  .close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 2rem;
    height: 2rem;
    margin-left: auto;
    border: none;
    border-radius: calc((var(--radius-panel) - 0.5rem) * var(--corner-scale));
    corner-shape: var(--corner);
    background: transparent;
    color: var(--text-muted);
    cursor: pointer;
    transition:
      background-color var(--dur-fast) ease,
      color var(--dur-fast) ease,
      transform var(--spring-press-duration) var(--spring-press);
  }
  .close:hover {
    background: color-mix(in oklab, var(--neutral-10) 7%, transparent);
    color: var(--text-default);
  }
  .close:active {
    transform: scale(0.94);
  }
  .close:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
  .body {
    flex: 1 1 auto;
    min-height: 0;
    padding: 0.25rem 1.25rem 1.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .foot {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    padding: 0.75rem 1.25rem;
    box-shadow: inset 0 1px 0 var(--border-default);
  }
  :global(:where(html.ui-refined)) .close {
    border-radius: calc((var(--radius-panel) - 0.5rem) * var(--corner-scale));
  }
</style>
