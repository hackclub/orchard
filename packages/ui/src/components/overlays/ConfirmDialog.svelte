<script lang="ts">
  import ActionButton from './ActionButton.svelte';
  import Dialog from './Dialog.svelte';
  import DialogIntro from './DialogIntro.svelte';
  import Glyph from './Glyph.svelte';
  import type { ConfirmDialogProps } from './types';

  let {
    open = $bindable(false),
    title,
    description = undefined,
    confirmLabel = 'Delete',
    cancelLabel = 'Cancel',
    danger = true,
    confirmText = null,
    icon = undefined,
    media = undefined,
    onconfirm = undefined,
    oncancel = undefined,
    children = undefined
  }: ConfirmDialogProps = $props();

  const uid = $props.id();

  let typed = $state('');
  let wasOpen = false;

  const ready = $derived(!confirmText || typed.trim() === confirmText.trim());

  $effect(() => {
    if (open && !wasOpen) typed = '';
    wasOpen = open;
  });

  function cancel() {
    if (!open) return;
    open = false;
    oncancel?.();
  }

  function confirm() {
    if (!open || !ready) return;
    open = false;
    onconfirm?.();
  }
</script>

{#snippet mark()}
  <span class="mark" class:mark--danger={danger} aria-hidden="true">
    <Glyph name={danger ? 'trash' : 'warning'} size={24} weight={1.75} />
  </span>
{/snippet}

<Dialog
  bind:open
  size="sm"
  closable={false}
  dismissable
  labelledby="{uid}-title"
  onclose={() => oncancel?.()}
>
  <div class="confirm">
    <DialogIntro
      id="{uid}-title"
      {title}
      {description}
      {icon}
      media={media ?? (icon ? undefined : mark)}
      tone={danger ? 'error' : 'warning'}
    />
    {#if children}{@render children()}{/if}
    {#if confirmText}
      <form
        class="type"
        onsubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        <label class="type-label" for="{uid}-confirm">
          Type <code class="type-code">{confirmText}</code> to confirm
        </label>
        <input
          id="{uid}-confirm"
          class="field"
          bind:value={typed}
          placeholder={confirmText}
          autocomplete="off"
          spellcheck="false"
        />
      </form>
    {/if}
  </div>
  {#snippet footer()}
    <ActionButton variant="ghost" focusFirst={danger} onclick={cancel}>{cancelLabel}</ActionButton>
    <ActionButton variant={danger ? 'danger' : 'primary'} disabled={!ready} onclick={confirm}>
      {confirmLabel}
    </ActionButton>
  {/snippet}
</Dialog>

<style>
  .mark {
    display: inline-flex;
    color: var(--status-warning);
  }
  .mark--danger {
    color: var(--red-9);
  }
  .confirm,
  .type {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }
  .type {
    gap: 0.5rem;
  }
  .type-label {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .type-code {
    padding: 0.0625rem 0.3125rem;
    border-radius: calc(var(--radius-xs) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-active);
    color: var(--text-default);
    font-family: inherit;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .field {
    display: block;
    width: 100%;
    min-width: 0;
    height: 2rem;
    padding: 0 0.6875rem;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-10) 6%, transparent);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--neutral-10) 6%, transparent);
    color: var(--text-default);
    font-size: var(--text-body);
    transition:
      box-shadow var(--dur-fast) ease,
      background-color var(--dur-fast) ease;
  }
  .field::placeholder {
    color: var(--text-muted);
  }
  .field:hover:not(:focus) {
    background: color-mix(in oklab, var(--neutral-10) 8%, transparent);
  }
  .field:focus {
    outline: none;
    background: var(--bg-surface);
    box-shadow:
      inset 0 0 0 1px var(--accent-solid),
      0 0 0 3.5px color-mix(in oklab, var(--accent-solid) 22%, transparent);
  }
</style>
