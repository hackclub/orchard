<script lang="ts">
  import { tick } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { Button, group, grow, press, tip } from '@orchardlabs/ui';
  import { ChevronDown, Link, PanelRight } from 'lucide-svelte';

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

  const actions = [
    { name: 'Redeploy', done: 'Redeploy started' },
    { name: 'Roll back', done: 'Rolling back to 9c07d15' },
    { name: 'Restart', done: 'Restart started' },
    { name: 'Open build logs', done: 'Build logs opened' }
  ];

  let menu = $state<HTMLElement>();
  let menuTrigger = $state<HTMLElement>();
  let menuOpen = $state(false);
  let status = $state('Deployed 4 minutes ago');

  let sheet = $state<HTMLDialogElement>();
  let sheetTrigger = $state<HTMLElement | null>(null);
  let sheetOpen = $state(false);

  const edge = () => (narrow.current ? ('bottom' as const) : undefined);

  function place(panel: HTMLElement | undefined, trigger: HTMLElement | undefined, docks = false) {
    if (!panel || !trigger) return;
    if (docks && narrow.current) {
      panel.style.left = '';
      panel.style.top = '';
      return;
    }
    const gap = 8;
    const at = trigger.getBoundingClientRect();
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const below = at.bottom + gap;
    const above = at.top - gap - height;
    const top = below + height <= window.innerHeight - gap || above < gap ? below : above;
    const within = (value: number, room: number) => Math.max(gap, Math.min(value, room - gap));
    panel.style.left = `${within(at.left, window.innerWidth - width)}px`;
    panel.style.top = `${within(top, window.innerHeight - height)}px`;
  }

  const placePopover = () => place(popover, popoverTrigger, true);
  const placeMenu = () => place(menu, menuTrigger);

  function placeAll() {
    if (popoverOpen) placePopover();
    if (menuOpen) placeMenu();
  }

  const labels = [
    ['ready', 'Copy link'],
    ['done', 'Copied'],
    ['failed', 'Could not copy']
  ] as const;

  const items = () => [...(menu?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];

  async function toggleMenu(event: MouseEvent) {
    menuTrigger = event.currentTarget as HTMLElement;
    if (menuOpen) return closeMenu();
    menu?.showPopover();
    placeMenu();
    menuOpen = true;
    await tick();
    items()[0]?.focus();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menuTrigger?.focus();
  }

  function onmenukey(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLElement);
    all[(at + step + all.length) % all.length]?.focus();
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
    if (event.key === 'Escape' && menuOpen) return closeMenu();
    if (event.key === 'Escape' && popoverOpen) return closePopover();
    if (event.key.toLowerCase() !== 'd' || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [contenteditable], dialog, [popover]')) return;
    openSheet(null);
  }

  function left(event: FocusEvent, panel?: HTMLElement, trigger?: HTMLElement) {
    const to = event.relatedTarget;
    return to instanceof Node && !panel?.contains(to) && !trigger?.contains(to);
  }

  function onpointerdown(event: PointerEvent) {
    const target = event.target as Node;
    if (popoverOpen && !popover?.contains(target) && !popoverTrigger?.contains(target))
      popoverOpen = false;
    if (menuOpen && !menu?.contains(target) && !menuTrigger?.contains(target)) menuOpen = false;
  }
</script>

<svelte:window {onkeydown} {onpointerdown} onresize={placeAll} onscrollcapture={placeAll} />

<div class="flex flex-wrap items-center gap-2">
  <Button aria-expanded={menuOpen} aria-haspopup="menu" onclick={toggleMenu}>
    Actions
    <ChevronDown size={16} aria-hidden="true" />
  </Button>
  <Button icon={Link} aria-expanded={popoverOpen} aria-haspopup="dialog" onclick={togglePopover}
    >Share preview link</Button
  >
  <Button
    icon={PanelRight}
    shortcut="D"
    aria-haspopup="dialog"
    onclick={(event: MouseEvent) => openSheet(event.currentTarget as HTMLElement)}
    >View deployment details</Button
  >
</div>

<p class="status" aria-live="polite">{status}</p>

<div
  bind:this={menu}
  class="menu"
  popover="manual"
  role="menu"
  aria-label="Actions"
  tabindex="-1"
  inert={!menuOpen}
  onkeydown={onmenukey}
  onfocusout={(event) => {
    if (left(event, menu, menuTrigger)) menuOpen = false;
  }}
  {@attach group('plate', { glide: false })}
  {@attach grow({
    open: () => menuOpen,
    trigger: () => menuTrigger,
    kind: 'menu',
    onclosed: () => menu?.hidePopover()
  })}
>
  {#each actions as action (action.name)}
    <button
      type="button"
      class="action"
      role="menuitem"
      onclick={() => {
        status = action.done;
        closeMenu();
      }}
      {@attach press('tint')}
    >
      {action.name}
    </button>
  {/each}
</div>

<div
  bind:this={popover}
  class="popover"
  popover="manual"
  role="dialog"
  aria-label="Preview link"
  inert={!popoverOpen}
  onfocusout={(event) => {
    if (left(event, popover, popoverTrigger)) popoverOpen = false;
  }}
  {@attach grow({
    open: () => popoverOpen,
    trigger: () => popoverTrigger,
    kind: 'popover',
    edge,
    onclosed: () => popover?.hidePopover()
  })}
>
  <p class="url" {@attach tip(() => url)} data-truncates>{url}</p>
  <div class="flex gap-2">
    <Button size="sm" variant="primary" onclick={copyLink}>
      <span class="swap">
        {#each labels as [state, label] (state)}
          <span aria-hidden={copy !== state} data-shown={copy === state || undefined}>{label}</span>
        {/each}
      </span>
    </Button>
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
  .swap {
    display: grid;
    justify-items: center;
  }
  .swap > span {
    grid-area: 1 / 1;
    visibility: hidden;
  }
  .swap > span[data-shown] {
    visibility: visible;
  }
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
  .status {
    margin-top: var(--space-3);
    color: var(--text-muted);
    font-size: var(--text-footnote);
  }
  .menu {
    position: fixed;
    inset: auto;
    display: none;
    width: 13rem;
    margin: 0;
    padding: var(--space-1);
    border: 0;
    border-radius: calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-raised);
    box-shadow: var(--shadow-floating);
    color: var(--text-default);
  }
  .menu:popover-open {
    display: grid;
  }
  .action {
    display: flex;
    align-items: center;
    height: 2.25rem;
    padding: 0 var(--space-3);
    border-radius: calc((var(--radius-panel) - var(--space-1)) * var(--corner-scale));
    corner-shape: var(--corner);
    font-size: var(--text-callout);
    text-align: left;
    cursor: pointer;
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
