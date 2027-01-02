<script lang="ts">
  import { untrack } from 'svelte';
  import type { Placement } from '../../contracts';
  import { grow } from '../../motion/index';
  import { motionLevel, springTiming } from './motion.svelte';
  import { followTheme } from './scope';
  import { tipClosed, tipOpened } from './tips';

  type Shown = { anchor: HTMLElement; text: string; placement: Placement };

  let { shown }: { shown: () => Shown | null } = $props();

  const GAP = 8;
  let bubble = $state<HTMLElement>();
  let last = $state<Shown | null>(null);
  let warm = $state(false);

  const current = $derived(shown());

  $effect.pre(() => {
    if (current) last = current;
  });

  function place(el: HTMLElement, { anchor, placement }: Shown) {
    const at = anchor.getBoundingClientRect();
    const width = el.offsetWidth;
    const height = el.offsetHeight;
    const above = at.top - height - GAP;
    const below = at.bottom + GAP;
    const fitsBelow = below + height <= window.innerHeight - GAP;
    const under = placement.startsWith('bottom') ? fitsBelow || above < GAP : above < GAP;
    const left = Math.min(
      Math.max(GAP, at.left + at.width / 2 - width / 2),
      Math.max(GAP, document.documentElement.clientWidth - width - GAP)
    );
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(under ? below : Math.max(GAP, above))}px`;
  }

  $effect(() => {
    const el = bubble;
    const next = current;
    if (!el || !next) return;
    return untrack(() => {
      if (el.matches(':popover-open')) el.hidePopover();
      const unfollow = followTheme(next.anchor, el);
      el.showPopover();
      place(el, next);
      const opened = tipOpened(el);
      warm = opened.warm;
      const to = el.getBoundingClientRect();
      if (opened.from && motionLevel() === 'full') {
        const dx = opened.from.left - to.left;
        const dy = opened.from.top - to.top;
        if (dx || dy)
          el.animate(
            [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }],
            springTiming('glide', { distance: Math.hypot(dx, dy) })
          );
      }
      const follow = () => place(el, next);
      window.addEventListener('scroll', follow, { capture: true, passive: true });
      window.addEventListener('resize', follow);
      return () => {
        unfollow();
        window.removeEventListener('scroll', follow, { capture: true });
        window.removeEventListener('resize', follow);
        warm = false;
        tipClosed(el, el.getBoundingClientRect());
      };
    });
  });
</script>

<div
  bind:this={bubble}
  popover="manual"
  role="tooltip"
  class="tip ui-grow"
  data-warm={warm ? '' : undefined}
  {@attach grow({
    open: () => !!current,
    trigger: () => last?.anchor,
    kind: 'tooltip',
    onclosed: () => {
      if (bubble?.matches(':popover-open')) bubble.hidePopover();
    }
  })}
>
  {last?.text}
</div>

<style>
  .tip {
    position: fixed;
    inset: auto;
    z-index: var(--z-tooltip);
    width: max-content;
    max-width: min(18rem, calc(100vw - var(--space-4)));
    margin: 0;
    padding: calc(var(--space-1) * 1.25) var(--space-2);
    border: 0;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--ink);
    color: var(--bg-app);
    font-family: var(--font-sans);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--lh-caption);
    text-align: start;
    white-space: pre-line;
    overflow-wrap: anywhere;
    box-shadow: var(--shadow-floating);
    pointer-events: none;
  }
  .tip[data-warm],
  .tip[data-handoff] {
    transition: none;
  }
</style>
