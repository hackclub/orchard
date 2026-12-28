<script lang="ts">
  import { Trash2, TriangleAlert } from 'lucide-svelte';
  import Button from '../forms/Button.svelte';
  import Input from '../forms/Input.svelte';
  import Dialog from './Dialog.svelte';
  import DialogIntro from './DialogIntro.svelte';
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
      icon={icon ?? (danger ? Trash2 : TriangleAlert)}
      {media}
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
        <Input
          id="{uid}-confirm"
          bind:value={typed}
          placeholder={confirmText}
          autocomplete="off"
          spellcheck={false}
        />
      </form>
    {/if}
  </div>
  {#snippet footer()}
    <Button variant="ghost" data-focus-first={danger || undefined} onclick={cancel}>
      {cancelLabel}
    </Button>
    <Button variant={danger ? 'danger' : 'primary'} disabled={!ready} onclick={confirm}>
      {confirmLabel}
    </Button>
  {/snippet}
</Dialog>

<style>
  .confirm,
  .type {
    display: flex;
    flex-direction: column;
    gap: var(--gap-field);
  }
  .type {
    gap: var(--gap-label);
  }
  .type-label {
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    color: var(--material-text-muted, var(--text-muted));
    overflow-wrap: anywhere;
  }
  .type-code {
    padding: 0 var(--space-1);
    border-radius: calc(var(--radius-mark-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--ink) calc(var(--wash-hover) * 100%), transparent);
    color: var(--material-text, var(--text-default));
    font-family: inherit;
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
</style>
