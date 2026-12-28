<script lang="ts">
  import { grow, IconButton } from '@orchardlabs/ui';
  import { modalKeys } from '@orchardlabs/ui/components/overlays/modal.svelte.ts';
  import { X } from 'lucide-svelte';
  import AccentPicker from './AccentPicker.svelte';
  import DocsNav from './DocsNav.svelte';

  let {
    open = $bindable(false),
    trigger
  }: { open?: boolean; trigger: () => Element | null | undefined } = $props();

  let dialog = $state<HTMLDialogElement | null>(null);
  let mounted = $state(false);
  let placed = $state(false);

  $effect(() => {
    if (open) mounted = true;
  });

  const modal = (el: HTMLDialogElement) => {
    el.showModal();
    el.focus();
    placed = true;
    return () => {
      placed = false;
    };
  };

  const close = () => {
    open = false;
  };

  function closed() {
    dialog?.close();
    mounted = false;
  }

  function outside(event: MouseEvent) {
    if (event.target !== dialog) return;
    const box = dialog!.getBoundingClientRect();
    if (event.clientX > box.right) close();
  }
</script>

{#if mounted}
  <dialog
    bind:this={dialog}
    aria-label="Orchard UI"
    data-material="thick"
    tabindex="-1"
    onkeydown={(event) => modalKeys(event, dialog, close)}
    oncancel={(event) => {
      if (event.target !== dialog) return;
      event.preventDefault();
      close();
    }}
    onclick={outside}
    {@attach grow({
      open: () => open && placed,
      trigger,
      kind: 'sheet',
      onclosed: closed
    })}
    {@attach modal}
  >
    <DocsNav touch>
      {#snippet tools()}
        <AccentPicker />
        <IconButton icon={X} label="Close navigation" onclick={close} />
      {/snippet}
    </DocsNav>
  </dialog>
{/if}

<style>
  dialog {
    position: fixed;
    inset: 0 auto 0 0;
    box-sizing: border-box;
    width: var(--nav-width);
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border-width: 0 1px 0 0;
    border-radius: 0 calc(var(--radius-sheet) * var(--corner-scale))
      calc(var(--radius-sheet) * var(--corner-scale)) 0;
    corner-shape: var(--corner);
    outline: none;
    box-shadow: var(--elev-4);
  }
  dialog::backdrop {
    background: color-mix(in oklab, black 22%, transparent);
    opacity: 0;
    transition: opacity var(--fade-long) var(--curve-in);
  }
  :global(:root.dark) dialog::backdrop {
    background: color-mix(in oklab, black 45%, transparent);
  }
  dialog:global([data-open])::backdrop {
    opacity: 1;
    transition: opacity var(--fade-long) var(--curve-out);
  }
</style>
