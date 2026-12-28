<script lang="ts">
  import { tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { Button, grow } from '@orchardlabs/ui';
  import { Link, PanelRight } from 'lucide-svelte';

  const narrow = new MediaQuery('width < 48rem');
  const url = 'https://storefront-pr-218.preview.example.com';
  const details = [
    ['Commit', 'a41c9e2 Fix tax rounding at checkout'],
    ['Branch', 'fix/checkout-tax'],
    ['Started', '27 Dec 2026, 14:02'],
    ['Duration', '1 min 48 s'],
    ['Image', 'registry.example.com/storefront:a41c9e2']
  ];

  let popover = $state<HTMLElement>();
  let popoverTrigger = $state<HTMLElement>();
  let popoverOpen = $state(false);
  let copy = $state<'ready' | 'done' | 'failed'>('ready');

  let sheet = $state<HTMLDialogElement>();
  let sheetTrigger = $state<HTMLElement | null>(null);
  let sheetOpen = $state(false);

  const edge = () => (narrow.current ? ('bottom' as const) : undefined);

  function placePopover() {
    if (!popover || !popoverTrigger) return;
    if (narrow.current) {
      popover.style.left = '';
      popover.style.top = '';
      return;
    }
    const at = popoverTrigger.getBoundingClientRect();
    const width = popover.offsetWidth;
    const left = Math.min(Math.max(8, at.left), window.innerWidth - width - 8);
    popover.style.left = `${left}px`;
    popover.style.top = `${at.bottom + 8}px`;
  }

  async function togglePopover(event: MouseEvent) {
    popoverTrigger = event.currentTarget as HTMLElement;
    if (popoverOpen) return closePopover();
    copy = 'ready';
    popover?.showPopover();
    placePopover();
    popoverOpen = true;
    await tick();
    popover?.querySelector<HTMLElement>('button')?.focus();
  }

  function closePopover() {
    if (!popoverOpen) return;
    popoverOpen = false;
    popoverTrigger?.focus();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      copy = 'done';
    } catch {
      copy = 'failed';
    }
  }

  function openSheet(from: HTMLElement | null) {
    if (sheetOpen) return;
    sheetTrigger = from;
    if (!sheet?.open) sheet?.showModal();
    sheetOpen = true;
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && popoverOpen) return closePopover();
    if (event.key.toLowerCase() !== 'd' || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable], dialog, [popover]')) return;
    openSheet(null);
  }

  function onpointerdown(event: PointerEvent) {
    if (!popoverOpen) return;
    const target = event.target as Node;
    if (popover?.contains(target) || popoverTrigger?.contains(target)) return;
    popoverOpen = false;
  }
</script>

<svelte:window {onkeydown} {onpointerdown} onresize={placePopover} onscrollcapture={placePopover} />

<div class="flex flex-wrap items-center gap-2">
  <Button icon={Link} aria-expanded={popoverOpen} aria-haspopup="dialog" onclick={togglePopover}
    >Preview link</Button
  >
  <Button
    icon={PanelRight}
    shortcut="D"
    aria-haspopup="dialog"
    onclick={(event: MouseEvent) => openSheet(event.currentTarget as HTMLElement)}
    >Deployment details</Button
  >
</div>

<div
  bind:this={popover}
  class="popover"
  popover="manual"
  role="dialog"
  aria-label="Preview link"
  inert={!popoverOpen}
  {@attach grow({
    open: () => popoverOpen,
    trigger: () => popoverTrigger,
    kind: 'popover',
    edge,
    onclosed: () => popover?.hidePopover()
  })}
>
  <p class="url" title={url} data-truncates>{url}</p>
  <div class="flex gap-2">
    <Button size="sm" variant="primary" onclick={copyLink}
      >{copy === 'done' ? 'Copied' : copy === 'failed' ? 'Could not copy' : 'Copy link'}</Button
    >
    <Button size="sm" onclick={closePopover}>Close</Button>
  </div>
</div>

<dialog
  bind:this={sheet}
  class="sheet"
  aria-label="Deployment details"
  oncancel={(event) => {
    event.preventDefault();
    sheetOpen = false;
  }}
  onclick={(event) => {
    if (event.target === sheet) sheetOpen = false;
  }}
  {@attach grow({
    open: () => sheetOpen,
    trigger: () => sheetTrigger,
    kind: 'sheet',
    edge,
    onclosed: () => sheet?.close()
  })}
>
  <div class="body">
    <h3 class="text-title-3 text-fg">Deployment details</h3>
    <dl class="details">
      {#each details as [name, value] (name)}
        <div>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      {/each}
    </dl>
    <div class="flex justify-end">
      <Button onclick={() => (sheetOpen = false)}>Close</Button>
    </div>
  </div>
</dialog>

<style>
  .popover {
    position: fixed;
    inset: auto;
    display: none;
    gap: var(--space-3);
    width: 20rem;
    max-width: calc(100vw - 1rem);
    margin: 0;
    padding: var(--card-pad);
    border: 0;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-default);
  }
  .popover:popover-open {
    display: grid;
  }
  .url {
    overflow: hidden;
    color: var(--text-muted);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sheet {
    position: fixed;
    inset: 0.5rem 0.5rem 0.5rem auto;
    width: 30rem;
    max-width: calc(100vw - 1rem);
    height: auto;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: calc(var(--radius-sheet) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-overlay);
    color: var(--text-default);
  }
  .sheet::backdrop {
    background: rgb(0 0 0 / 0.4);
    opacity: 0;
    transition: opacity var(--fade-long) var(--curve-out);
  }
  :global(.dark) .sheet::backdrop {
    background: rgb(0 0 0 / 0.6);
  }
  .sheet:global([data-open])::backdrop {
    opacity: 1;
  }
  @starting-style {
    .sheet:global([data-open])::backdrop {
      opacity: 0;
    }
  }
  .body {
    display: grid;
    gap: var(--space-6);
    align-content: start;
    min-height: 100%;
    padding: var(--space-6);
  }
  .details {
    display: grid;
    gap: var(--space-3);
    font-size: var(--text-callout);
  }
  .details > div {
    display: grid;
    gap: var(--space-1);
  }
  dt {
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  dd {
    overflow-wrap: anywhere;
  }
  @media (width < 48rem) {
    .popover {
      inset: auto 0 0;
      width: auto;
      max-width: none;
      padding-bottom: var(--space-6);
      border-radius: calc(var(--radius-sheet) * var(--corner-scale))
        calc(var(--radius-sheet) * var(--corner-scale)) 0 0;
    }
    .sheet {
      inset: auto 0 0;
      width: 100%;
      max-width: none;
      max-height: calc(100dvh - 3rem);
      border-radius: calc(var(--radius-sheet) * var(--corner-scale))
        calc(var(--radius-sheet) * var(--corner-scale)) 0 0;
    }
    .body {
      padding: var(--space-4);
    }
  }
</style>
