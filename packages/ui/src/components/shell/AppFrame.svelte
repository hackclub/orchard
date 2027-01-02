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
    --frame-pad: calc(var(--space-2) + var(--space-1) / 2);
    --sidebar-w: 100%;
    --sidebar-rail-w: 100%;
    --sidebar-radius: calc(
      max(0px, var(--screen-radius, calc(var(--radius-lg) + var(--frame-pad))) - var(--frame-pad)) *
        var(--corner-scale)
    );
    --bar-menu: none;
    --bar-clear: 0px;
    position: relative;
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: var(--space-3);
    box-sizing: border-box;
    height: var(--screen-h, 100dvh);
    padding: var(--frame-pad);
    overflow: hidden;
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
    .frame--wide-bar {
      --sidebar-radius: 0;
      --sidebar-edge: -1px 0 0 0;
      --sidebar-shadow: 0 0 #0000;
      --topbar-h: var(--bar-height);
      --bar-clear: var(--bar-height);
      gap: 0;
      padding: 0;
    }
    .frame--wide-bar.frame--scrolled {
      --sidebar-line: 1;
    }
    .frame--wide-bar .content {
      margin: 0;
    }
  }
  .frame--collapsed .side {
    width: var(--nav-width-collapsed);
  }
  .content {
    position: relative;
    min-width: 0;
    margin: calc(var(--frame-pad) * -1) calc(var(--frame-pad) * -1) calc(var(--frame-pad) * -1) 0;
    overflow-y: auto;
    scroll-padding-top: var(--bar-clear);
  }
  .top {
    display: none;
  }
  .frame--wide-bar {
    --sidebar-top: 0px;
    --sidebar-bar: var(--bar-height);
  }
  .frame--wide-bar .top {
    display: contents;
  }
  .scrim {
    position: absolute;
    inset: 0;
    z-index: var(--z-nav);
    background: var(--scrim);
    opacity: 0;
    transition: opacity var(--fade-out) var(--curve-in);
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
      --bar-clear: calc(var(--space-10) + var(--space-1));
      --sidebar-radius: 0 calc(var(--radius-sheet) * var(--corner-scale))
        calc(var(--radius-sheet) * var(--corner-scale)) 0;
      --sidebar-edge: -1px 0 0 0;
      --sidebar-shadow: 0 0 #0000;
      --sidebar-line: 0;
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
      padding: 0;
    }
    .content {
      margin: 0;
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
