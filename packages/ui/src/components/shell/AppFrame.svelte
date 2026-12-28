<script lang="ts">
  import { setContext, tick, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { grow } from '../../motion/index';
  import type { AppFrameProps } from './types';

  let {
    sidebar,
    topbar = undefined,
    backdrop = undefined,
    collapsed = false,
    open = $bindable(false),
    wideBar = false,
    path = undefined,
    children
  }: AppFrameProps = $props();

  let scrolled = $state(false);

  const places = new Map<string, number>();
  let shown: string | undefined;
  let wentBack = false;
  let followed = false;

  function remember(top: number) {
    scrolled = top > 4;
    if (shown !== undefined && shown === path) places.set(shown, top);
  }

  function leave(event: MouseEvent) {
    wentBack = false;
    const link = (event.target as Element).closest('a[href]');
    if (!link) return;
    if (side?.contains(link)) open = false;
    followed = true;
    setTimeout(() => (followed = false));
  }

  $effect(() => {
    const next = path;
    untrack(() => {
      if (shown !== undefined && next !== undefined && next !== shown) {
        content?.scrollTo(0, wentBack ? (places.get(next) ?? 0) : 0);
        places.set(next, content?.scrollTop ?? 0);
      }
      shown = next;
      wentBack = false;
    });
  });

  const narrow = new MediaQuery('width < 900px', false);
  const sheet = $derived(open && narrow.current);
  let side = $state<HTMLElement>();
  let content = $state<HTMLElement>();
  let present = $state(false);
  setContext('ui-frame-sheet', () => present);

  $effect(() => {
    if (!sheet) return;
    const opener = document.activeElement;
    present = true;
    tick().then(() => side?.querySelector<HTMLElement>('a[href], button')?.focus());
    return () => {
      const at = document.activeElement;
      const lost = !at || at === document.body || side?.contains(at);
      if (lost && opener instanceof HTMLElement)
        tick().then(() => opener.focus({ preventScroll: true }));
    };
  });

  $effect(() => {
    if (narrow.current) return;
    present = false;
    untrack(() => (open = false));
  });

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || !sheet) return;
    if (side?.querySelector('[aria-haspopup][aria-expanded="true"]')) return;
    open = false;
  }
</script>

<svelte:window {onkeydown} onclickcapture={leave} onpopstate={() => (wentBack = !followed)} />

<div
  class="frame"
  class:frame--collapsed={collapsed}
  class:frame--scrolled={scrolled}
  class:frame--wide-bar={wideBar}
>
  {#if backdrop}<div class="backdrop">{@render backdrop()}</div>{/if}
  {#if present}
    <div
      class="scrim"
      class:scrim--on={sheet}
      role="presentation"
      onclick={() => (open = false)}
    ></div>
  {/if}
  <aside
    class="side"
    class:side--sheet={present}
    bind:this={side}
    {@attach present &&
      grow({
        open: () => sheet,
        kind: 'sheet',
        edge: () => 'left',
        onclosed: () => (present = false)
      })}
  >
    {@render sidebar()}
  </aside>
  <main
    class="content"
    bind:this={content}
    inert={sheet}
    onscroll={(event) => remember(event.currentTarget.scrollTop)}
  >
    {#if topbar}<div class="top">{@render topbar(scrolled)}</div>{/if}
    {@render children()}
  </main>
</div>

<style>
  .frame {
    --sidebar-w: 100%;
    --sidebar-rail-w: 100%;
    --sidebar-radius: 0;
    --sidebar-edge: -1px 0 0 0;
    --bar-menu: none;
    --bar-inset: var(--page-gutter);
    --bar-top: var(--space-2);
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    height: var(--screen-h, 100dvh);
    overflow: hidden;
  }
  .frame--scrolled {
    --sidebar-line: 1;
  }
  .frame:has(> .backdrop) {
    --page-desc: var(--text-default);
  }
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
  }
  .side {
    position: relative;
    z-index: 1;
    width: var(--nav-width);
    min-width: 0;
    min-height: 0;
  }
  @media (width >= 900px) {
    .side {
      transition: width calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide);
    }
  }
  .frame--collapsed .side {
    width: var(--nav-width-collapsed);
  }
  .content {
    position: relative;
    min-width: 0;
    overflow-y: auto;
    scroll-padding-top: calc(var(--bar-height) + var(--bar-top));
  }
  .top {
    display: none;
  }
  .frame--wide-bar {
    --sidebar-top: var(--bar-top);
  }
  .frame--wide-bar .top {
    display: contents;
  }
  .scrim {
    position: absolute;
    inset: 0;
    z-index: var(--z-nav);
    background: color-mix(in oklab, black 40%, transparent);
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
  }
  :global(.dark) .scrim {
    background: color-mix(in oklab, black 60%, transparent);
  }
  .scrim--on {
    opacity: 1;
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @starting-style {
    .scrim--on {
      opacity: 0;
    }
  }
  @media (width < 900px) {
    .frame {
      --bar-menu: inline-flex;
      --sidebar-radius: 0 calc(var(--radius-sheet) * var(--corner-scale))
        calc(var(--radius-sheet) * var(--corner-scale)) 0;
      --sidebar-line: 0;
      grid-template-columns: minmax(0, 1fr);
    }
    .top {
      display: contents;
    }
    .side,
    .frame--collapsed .side {
      display: none;
      width: min(var(--nav-width), 84vw);
    }
    .side--sheet,
    .frame--collapsed .side--sheet {
      position: absolute;
      inset: 0 auto 0 0;
      z-index: calc(var(--z-nav) + 1);
      display: block;
      border-radius: var(--sidebar-radius);
      corner-shape: var(--corner);
    }
  }
</style>
