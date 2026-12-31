<script lang="ts">
  import { X } from '@lucide/svelte';
  import { setContext, type Snippet } from 'svelte';
  import '../overlays/overlays.css';
  import IconButton from '../forms/IconButton.svelte';
  import { landFocus } from '../overlays/focus';
  import { modalKeys, modalLayer } from '../overlays/modal.svelte';
  import { scrollStop } from '../overlays/scroll';
  import { provideChartAxis } from './chart-axis.svelte';

  let {
    open = $bindable(false),
    title,
    card,
    actions,
    children
  }: {
    open?: boolean;
    title: string;
    card: () => HTMLElement | null;
    actions?: Snippet;
    children: Snippet;
  } = $props();

  const uid = $props.id();
  let dialog = $state<HTMLDialogElement | null>(null);
  let rendered = $state(false);

  setContext('ui-modal-entrance', true);
  provideChartAxis();

  $effect(() => {
    if (open) rendered = true;
  });

  const close = () => (open = false);
</script>

{#if rendered}
  <dialog
    bind:this={dialog}
    tabindex="-1"
    class="ui-modal ui-layer ui-grow explore"
    class:ui-modal--closing={!open}
    data-material="thick"
    aria-labelledby="{uid}-title"
    onclick={(event) => {
      if (event.target === dialog) close();
    }}
    onkeydown={(event) => modalKeys(event, dialog, close)}
    oncancel={(event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      close();
    }}
    onclose={(event) => {
      if (event.target !== dialog || dialog?.open) return;
      open = false;
    }}
    {@attach modalLayer({
      open: () => open,
      onClosed: () => (rendered = false),
      land: landFocus,
      origin: card
    })}
  >
    <header>
      <h2 id="{uid}-title">{title}</h2>
      <div class="actions">
        {#if actions}{@render actions()}{/if}
        <IconButton size="sm" icon={X} label="Close" onclick={close} />
      </div>
    </header>
    <div class="ui-scroll-body body" {@attach scrollStop}>{@render children()}</div>
  </dialog>
{/if}

<style>
  .explore {
    --chart-ground: var(--bg-raised);
    --data-ground: var(--bg-raised);
    width: min(100vw - 2rem, 80rem);
    height: min(100dvh - 2rem, 58rem);
    max-height: none;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row) var(--gap-card);
    padding: var(--section-pad, 1rem) 1.5rem 0;
  }
  h2 {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    font-size: var(--text-headline);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-headline);
  }
  .actions {
    display: flex;
    align-items: center;
    gap: var(--gap-related);
    margin-left: auto;
  }
  .body {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--gap-card);
    min-height: 0;
    padding: var(--gap-card) 1.5rem 1.5rem;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  @media (width < 40rem) {
    header,
    .body {
      padding-inline: 1rem;
    }
  }
</style>
