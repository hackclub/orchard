<script lang="ts">
  import './overlays.css';
  import { setContext } from 'svelte';
  import { ui } from '../../config.svelte';
  import type { DialogProps } from '../../contracts';
  import Glyph from './Glyph.svelte';
  import { landFocus } from './focus';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { morphHeight, rise } from './motion.svelte';
  import { scrollStop } from './scroll';

  let {
    open = $bindable(false),
    title = undefined,
    description = undefined,
    size = 'md',
    align = 'viewport',
    closable = true,
    dismissable = undefined,
    onclose = undefined,
    labelledby = undefined,
    header = undefined,
    children,
    footer = undefined,
    class: className = ''
  }: DialogProps = $props();

  const uid = $props.id();

  setContext('ui-modal-entrance', true);

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let rendered = $state(false);

  const canDismiss = $derived(dismissable ?? closable);

  $effect(() => {
    if (open) rendered = true;
  });

  function requestClose() {
    if (!open) return;
    open = false;
    onclose?.();
  }

  function dismiss() {
    if (canDismiss) requestClose();
  }
</script>

{#if rendered}
  <dialog
    bind:this={dialogEl}
    tabindex="-1"
    class="ui-modal ui-modal--{size} {className}"
    class:ui-modal--content={align === 'content'}
    class:ui-modal--closing={!open}
    aria-labelledby={labelledby ?? (title && !header ? `${uid}-title` : undefined)}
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
      land: landFocus,
      from: () => ({ opacity: 0 }),
      enter: 'settle',
      leave: 'settle',
      hold: () => ui.refined
    })}
  >
    {#if header || title || closable}
      <div class="ui-modal-header">
        {#if header}
          {@render header()}
        {:else if title}
          <h2 class="ui-modal-title" id="{uid}-title">{title}</h2>
        {/if}
        {#if closable}
          <button
            type="button"
            class="ui-modal-close"
            aria-label="Close"
            title={ui.refined ? 'Close' : undefined}
            onclick={requestClose}
          >
            <Glyph name="close" />
          </button>
        {/if}
      </div>
    {/if}
    <div class="ui-modal-body ui-scroll-body" {@attach ui.refined ? scrollStop : undefined}>
      <div class="ui-modal-morph" {@attach morphHeight}>
        <div class="ui-modal-content" in:rise>
          {#if description}
            <p class="ui-modal-description" id="{uid}-desc">{description}</p>
          {/if}
          {@render children()}
        </div>
      </div>
    </div>
    {#if footer}
      <div class="ui-modal-footer">
        {@render footer()}
      </div>
    {/if}
  </dialog>
{/if}
