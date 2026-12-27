<script lang="ts">
  import { untrack } from 'svelte';
  import { springTiming } from '../overlays/motion.svelte';
  import type { AppFrameProps } from './types';

  let {
    sidebar,
    topbar = undefined,
    backdrop = undefined,
    collapsed = false,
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
    if (!(event.target as Element).closest('a[href]')) return;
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

  let side = $state<HTMLElement>();
  let content = $state<HTMLElement>();
  let from = { width: 0, left: 0 };
  let first = true;
  let running: Animation[] = [];

  $effect.pre(() => {
    void collapsed;
    if (side && content) {
      from = {
        width: side.getBoundingClientRect().width,
        left: content.getBoundingClientRect().left
      };
    }
  });

  $effect(() => {
    void collapsed;
    untrack(() => {
      if (first || !side || !content) {
        first = false;
        return;
      }
      for (const a of running) a.cancel();
      const width = side.getBoundingClientRect().width;
      const left = content.getBoundingClientRect().left;
      if (Math.abs(width - from.width) < 1) return;
      const timing = springTiming('snap', { distance: Math.abs(width - from.width) });
      running = [
        side.animate([{ width: `${from.width}px` }, { width: `${width}px` }], timing),
        content.animate(
          [{ transform: `translateX(${from.left - left}px)` }, { transform: 'none' }],
          timing
        )
      ];
    });
  });
</script>

<svelte:window onclickcapture={leave} onpopstate={() => (wentBack = !followed)} />

<div class="frame" class:frame--collapsed={collapsed}>
  {#if backdrop}<div class="backdrop">{@render backdrop()}</div>{/if}
  <aside class="side" bind:this={side}>{@render sidebar()}</aside>
  <main
    class="content"
    bind:this={content}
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
    position: relative;
    display: grid;
    grid-template-columns: 16rem minmax(0, 1fr);
    gap: 0.75rem;
    height: var(--screen-h, 100dvh);
    padding: 0.625rem;
    overflow: hidden;
  }
  .backdrop {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
  }
  .frame--collapsed {
    grid-template-columns: 3.25rem minmax(0, 1fr);
  }
  .side {
    position: relative;
    z-index: 1;
    min-width: 0;
    min-height: 0;
  }
  .content {
    position: relative;
    min-width: 0;
    margin: -0.625rem -0.625rem -0.625rem 0;
    overflow-y: auto;
  }
  .top {
    display: none;
  }
  @media (width < 900px) {
    .top {
      display: contents;
    }
    .content {
      margin-left: -0.625rem;
    }
    .frame {
      grid-template-columns: minmax(0, 1fr);
    }
    .side {
      display: none;
    }
  }
</style>
