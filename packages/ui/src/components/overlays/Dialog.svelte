<script lang="ts">
  import './overlays.css';
  import { setContext } from 'svelte';
  import type { DialogProps } from '../../contracts';
  import Glyph from './Glyph.svelte';
  import { landFocus } from './focus';
  import { modalKeys, modalLayer } from './modal.svelte';
  import { morphHeight, rise } from './motion.svelte';
  import { scrollStop } from './scroll';
  import { tip } from './tip.svelte';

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
    class="ui-modal ui-layer ui-grow ui-modal--{size} {className}"
    class:ui-modal--content={align === 'content'}
    class:ui-modal--closing={!open}
    data-material="thick"
    aria-labelledby={labelledby ?? (title && !header ? `${uid}-title` : undefined)}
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
      land: landFocus
    })}
  >
    {#if header || title || closable || description}
      <div class="ui-modal-header">
        <div class="ui-modal-bar">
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
              {@attach tip('Close')}
              onclick={requestClose}
            >
              <Glyph name="close" />
            </button>
          {/if}
        </div>
        {#if description}
          <p class="ui-modal-description" id="{uid}-desc">{description}</p>
        {/if}
      </div>
    {/if}
    <div class="ui-modal-body ui-scroll-body" {@attach scrollStop}>
      <div class="ui-modal-morph" {@attach morphHeight}>
        <div class="ui-modal-content" in:rise>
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
