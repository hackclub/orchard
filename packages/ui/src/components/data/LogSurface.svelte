<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import { motionLevel, springTiming } from '../../motion/index';
  import { hasOpenFloat } from '../overlays/focus';
  import { hostLogs } from './log-host.svelte';
  import LogToolbar from './LogToolbar.svelte';
  import { pop } from './motion';
  import type { LogAction } from './types';

  let {
    label,
    noun = 'logs',
    region = false,
    framed = true,
    toolbar = true,
    expandable = true,
    expanded = $bindable(false),
    animating = $bindable(false),
    onexpand = undefined,
    height = undefined,
    maxHeight = undefined,
    element = $bindable(null),
    lead = undefined,
    tools = undefined,
    actions = [],
    notice = undefined,
    style = '',
    class: className = '',
    children
  }: {
    label: string;
    noun?: string;
    region?: boolean;
    framed?: boolean;
    toolbar?: boolean;
    expandable?: boolean;
    expanded?: boolean;
    animating?: boolean;
    onexpand?: () => void;
    height?: string;
    maxHeight?: string;
    element?: HTMLElement | null;
    lead?: Snippet;
    tools?: Snippet;
    actions?: readonly LogAction[];
    notice?: Snippet;
    style?: string;
    class?: string;
    children: Snippet;
  } = $props();

  const COVERING: Keyframe = { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' };

  const host = hostLogs(() => framed && toolbar);

  let full = $state(untrack(() => expanded));
  let wanted = untrack(() => expanded);
  let home = $state(0);
  let holder = $state<HTMLElement>();
  let running: Animation | null = null;
  let floating = false;

  $effect.pre(() => {
    host.element = element;
    host.notice = notice;
  });

  function placedAt(rect: DOMRect): Keyframe {
    const right = Math.max(0, innerWidth - rect.width);
    const foot = Math.max(0, innerHeight - rect.height);
    const corner = element ? getComputedStyle(element).getPropertyValue('--log-r') : '0px';
    return {
      transform: `translate(${rect.left}px, ${rect.top}px)`,
      clipPath: `inset(0px ${right}px ${foot}px 0px round ${corner || '0px'})`
    };
  }

  function restingHeight(el: HTMLElement) {
    const { height: was, maxHeight: limit } = el.style;
    el.classList.remove('surface--full');
    el.style.height = height ?? '';
    el.style.maxHeight = maxHeight ?? '';
    const resting = el.offsetHeight;
    el.style.height = was;
    el.style.maxHeight = limit;
    el.classList.add('surface--full');
    return resting;
  }

  function run(el: HTMLElement, frames: Keyframe[], exit: boolean) {
    const mine = el.animate(frames, { ...springTiming('bounce', { exit }), fill: 'both' });
    running?.cancel();
    running = mine;
    mine.finished
      .then(() => {
        if (running !== mine) return;
        full = wanted;
        void tick().then(() => {
          if (running !== mine) return;
          running = null;
          mine.cancel();
          animating = false;
        });
      })
      .catch(() => {});
  }

  async function move(next: boolean) {
    const el = element;
    animating = true;
    if (el && next && !full) home = el.offsetHeight;
    if (!el || motionLevel() !== 'full') {
      running?.cancel();
      running = null;
      full = next;
      if (el && motionLevel() === 'reduced')
        el.animate({ opacity: [0, 1] }, springTiming('bounce'));
      await tick();
      if (wanted === next && !running) animating = false;
      return;
    }
    if (!next && !home) {
      home = restingHeight(el);
      await tick();
      if (wanted) return;
    }
    const live = getComputedStyle(el);
    const now = running && { transform: live.transform, clipPath: live.clipPath };
    if (next) {
      const from = now ?? placedAt(el.getBoundingClientRect());
      full = true;
      await tick();
      if (wanted) run(el, [from, COVERING], false);
      return;
    }
    run(el, [now ?? COVERING, holder ? placedAt(holder.getBoundingClientRect()) : COVERING], true);
  }

  $effect.pre(() => {
    const next = expanded;
    if (next === wanted) return;
    wanted = next;
    untrack(() => {
      move(next);
    });
  });

  $effect(() => () => {
    running?.cancel();
    running = null;
    animating = false;
  });

  function toggle() {
    if (onexpand) onexpand();
    else expanded = !expanded;
  }

  function before(event: KeyboardEvent) {
    if (event.key === 'Escape') floating = !!element && hasOpenFloat(element);
  }

  function collapses(event: KeyboardEvent) {
    return expanded && !onexpand && event.key === 'Escape' && !floating;
  }

  function outside(event: KeyboardEvent) {
    const target = event.target as Element;
    before(event);
    if (!collapses(event) || element?.contains(target) || !target.contains(element)) return;
    event.preventDefault();
    event.stopPropagation();
    expanded = false;
  }

  function keydown(event: KeyboardEvent) {
    if (!collapses(event) || event.defaultPrevented) return;
    event.preventDefault();
    expanded = false;
  }
</script>

<svelte:window onkeydowncapture={outside} />

{#if full}
  <div
    bind:this={holder}
    class="holder {className}"
    style:height="{home || 0}px"
    {style}
    aria-hidden="true"
  ></div>
{/if}
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
  bind:this={element}
  onkeydown={keydown}
  role={region ? 'region' : 'group'}
  aria-label={label}
  class="surface {className}"
  data-surface={framed ? 'card' : undefined}
  class:surface--framed={framed}
  class:surface--full={full}
  style:height={full ? undefined : height}
  style:max-height={full ? undefined : maxHeight}
  style:--log-bar={toolbar && framed ? `${host.bar}px` : '0px'}
  {style}
>
  {#if toolbar}
    <LogToolbar
      {host}
      {lead}
      {tools}
      {actions}
      {noun}
      {expanded}
      over={framed}
      onexpand={expandable && framed ? toggle : undefined}
    />
  {/if}
  <div class="stage">
    {@render children()}
    {#if notice && !host.viewed}<div class="notice" role="status" transition:pop>
        {@render notice()}
      </div>{/if}
  </div>
</div>

<style>
  .surface {
    --log-r: 0px;
    --log-inset: var(--space-2);
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    min-height: 0;
    color: var(--console-text);
    container: log / inline-size;
  }
  .surface--framed {
    --log-r: calc(var(--radius-panel) * var(--corner-scale));
    overflow: clip;
    border-radius: var(--log-r);
    corner-shape: var(--corner);
    background: var(--console-bg);
  }
  .surface--framed::after {
    position: absolute;
    inset: 0;
    z-index: 3;
    border-radius: inherit;
    corner-shape: inherit;
    box-shadow: inset 0 0 0 1px var(--console-edge);
    content: '';
    pointer-events: none;
  }
  .surface--full {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    border-radius: 0;
  }
  .surface--full > :global(*) {
    --log-r: 0px;
  }
  .holder {
    flex-shrink: 0;
    width: 100%;
    visibility: hidden;
  }
  .stage {
    position: relative;
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-height: 0;
  }
  .surface--framed > .stage:not(:has(:global([data-log-view]))) {
    padding: calc(var(--log-bar) + var(--space-3)) var(--space-3) var(--space-3);
    overflow: hidden;
  }
  .notice {
    position: absolute;
    right: 0;
    bottom: var(--space-6);
    left: 0;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    gap: var(--gap-related);
    width: fit-content;
    max-width: calc(100% - var(--space-12));
    margin-inline: auto;
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-3);
    --radius-control-sm: max(var(--radius-floor), var(--radius-control-lg) - var(--space-1));
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-floating);
    color: var(--text-default);
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    white-space: nowrap;
  }
</style>
