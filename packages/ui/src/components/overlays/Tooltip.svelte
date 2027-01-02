<script lang="ts">
  import { Tooltip } from 'melt/builders';
  import { ownIds } from './own-ids';
  import { untrack } from 'svelte';
  import type { TooltipProps } from '../../contracts';
  import { shortcutCaps } from './keys';
  import { floatMotion, motionLevel, springTiming } from './motion.svelte';
  import { TIP_DELAY, nextDelay, tipClosed, tipOpened } from './tips';

  let {
    text,
    placement = 'top',
    shortcut = undefined,
    delay = TIP_DELAY,
    pinned = false,
    children
  }: TooltipProps & { pinned?: boolean } = $props();

  let opened = $state(false);
  let asked = $state(0);

  const uid = $props.id();
  const tip = new Tooltip({
    open: () => opened || pinned,
    onOpenChange: (next) => (opened = next),
    openDelay: () => nextDelay(asked < 0 ? 0 : delay),
    closeDelay: 0,
    disableHoverableContent: true,
    floatingConfig: () => ({
      computePosition: { placement },
      offset: { mainAxis: 8 },
      shift: { padding: 8 }
    })
  });
  tip.ids = ownIds(tip.ids, uid);

  let host = $state<HTMLElement>();
  let bubble = $state<HTMLElement>();
  let warm = $state(false);

  function handleFocusIn(event: FocusEvent) {
    const target = event.target as HTMLElement;
    const inside = target.closest('[popover], dialog') === host?.closest('[popover], dialog');
    tip.open = inside && target.matches(':focus-visible');
  }

  function glide(el: HTMLElement, from: { left: number; top: number }) {
    requestAnimationFrame(() => {
      const to = el.getBoundingClientRect();
      if (!to.width || !tip.open) return;
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (!dx && !dy) return;
      el.animate(
        [{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }],
        springTiming('glide', { distance: Math.hypot(dx, dy) })
      );
    });
  }

  $effect(() => {
    const el = bubble;
    if (!tip.open || !el || pinned) return;
    untrack(() => {
      const opened = tipOpened(el);
      warm = opened.warm;
      if (opened.from && motionLevel() === 'full') glide(el, opened.from);
      if (warm) requestAnimationFrame(() => requestAnimationFrame(() => (warm = false)));
    });
    return () => {
      warm = false;
      const box = el.getBoundingClientRect();
      tipClosed(el, box);
    };
  });
</script>

<span
  class="trigger"
  {...tip.trigger}
  bind:this={host}
  onfocusin={handleFocusIn}
  onpointerentercapture={() => asked++}>{@render children()}</span
>
<div
  class="tip ui-grow"
  {...tip.content}
  bind:this={bubble}
  data-warm={warm ? '' : undefined}
  {@attach floatMotion(() => tip.open, { kind: 'tooltip', trigger: () => host, material: false })}
>
  {text}
  {#if shortcut}
    <span class="keys">
      {#each shortcutCaps(shortcut) as key, i (i)}<kbd class="cap">{key}</kbd>{/each}
    </span>
  {/if}
</div>

<style>
  .trigger {
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
  }
  .tip {
    z-index: var(--z-tooltip);
    align-items: center;
    gap: var(--gap-control);
    max-width: 18rem;
    overflow-wrap: anywhere;
    white-space: normal;
    text-align: start;
    margin: 0;
    padding: calc(var(--space-1) * 1.25) var(--space-2);
    border: 0;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: var(--ink);
    color: var(--bg-app);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    box-shadow: var(--shadow-floating);
    pointer-events: none;
  }
  .tip[data-open] {
    display: flex;
    pointer-events: none;
  }
  .tip:not([data-open]) {
    display: none;
  }
  .tip[data-warm],
  .tip[data-handoff] {
    transition: none;
  }
  .keys {
    display: inline-flex;
    flex-shrink: 0;
    gap: var(--space-1);
  }
  .cap {
    color: color-mix(in oklab, var(--bg-app) 60%, transparent);
    font-family: inherit;
  }
</style>
