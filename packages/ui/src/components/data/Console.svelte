<script lang="ts">
  import { Maximize2, Minimize2 } from 'lucide-svelte';
  import { tick, untrack } from 'svelte';
  import { motionLevel, springTiming } from '../../motion/index';
  import IconButton from '../forms/IconButton.svelte';
  import SessionTabs from './SessionTabs.svelte';
  import { pop } from './motion';
  import type { ConsoleProps } from './types';

  let {
    tabs,
    value = $bindable('logs'),
    label = 'Console',
    expanded = $bindable(false),
    onexpand = undefined,
    onselect = undefined,
    onclose = undefined,
    tools = undefined,
    notice = undefined,
    height = '100%',
    element = $bindable(null),
    style = '',
    class: className = '',
    children
  }: ConsoleProps = $props();

  let full = $state(untrack(() => expanded));
  let wanted = untrack(() => expanded);
  let running: Animation | null = null;

  function placedAt(rect: DOMRect): Keyframe {
    const right = Math.max(0, innerWidth - rect.width);
    const foot = Math.max(0, innerHeight - rect.height);
    const corner = element ? getComputedStyle(element).getPropertyValue('--console-r') : '0px';
    return {
      transform: `translate(${rect.left}px, ${rect.top}px)`,
      clipPath: `inset(0px ${right}px ${foot}px 0px round ${corner || '0px'})`
    };
  }

  const COVERING: Keyframe = { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)' };

  function homeRect(el: HTMLElement) {
    const { height: was } = el.style;
    el.classList.remove('console--full');
    el.style.height = height;
    const rect = el.getBoundingClientRect();
    const { transform } = getComputedStyle(el);
    const moved = new DOMMatrix(transform === 'none' ? '' : transform);
    el.style.height = was;
    el.classList.add('console--full');
    return new DOMRect(rect.x - moved.e, rect.y - moved.f, rect.width, rect.height);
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
        });
      })
      .catch(() => {});
  }

  async function move(next: boolean) {
    const el = element;
    if (!el || motionLevel() !== 'full') {
      running?.cancel();
      running = null;
      full = next;
      if (el && motionLevel() === 'reduced')
        el.animate({ opacity: [0, 1] }, springTiming('bounce'));
      return;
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
    run(el, [now ?? COVERING, placedAt(homeRect(el))], true);
  }

  $effect.pre(() => {
    const next = expanded;
    if (next === wanted) return;
    wanted = next;
    untrack(() => {
      move(next);
    });
  });

  $effect(() => () => running?.cancel());

  function toggle() {
    if (onexpand) onexpand();
    else expanded = !expanded;
  }

  function keydown(event: KeyboardEvent) {
    if (!expanded || onexpand || event.key !== 'Escape' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target === document.body || element?.contains(target.closest('.bar, [role="log"]')))
      expanded = false;
  }
</script>

<svelte:window onkeydown={keydown} />

<section
  bind:this={element}
  class="console {className}"
  class:console--full={full}
  aria-label={label}
  style:height={full ? undefined : height}
  {style}
>
  <div class="bar" class:bar--tools={tools}>
    <SessionTabs {label} items={tabs} bind:value {onselect} {onclose} />
    <div class="tools">
      {@render tools?.()}
      <IconButton
        icon={expanded ? Minimize2 : Maximize2}
        variant="ghost"
        size="sm"
        label={expanded ? 'Collapse console' : 'Expand console'}
        onclick={toggle}
      />
    </div>
  </div>
  <div class="stage">
    {@render children()}
    {#if notice}<div class="notice" role="status" transition:pop>{@render notice()}</div>{/if}
  </div>
</section>

<style>
  .console {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    border: 1px solid var(--console-edge);
    border-radius: var(--console-r);
    --console-r: calc(var(--radius-panel) * var(--corner-scale));
    --console-gap: var(--space-2);
    corner-shape: var(--corner);
    background: var(--console-bg);
    color: var(--console-text);
    overflow: clip;
    container: console / inline-size;
  }
  .console--full {
    position: fixed;
    inset: 0;
    z-index: var(--z-modal);
    border: none;
    border-radius: 0;
  }
  .bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--gap-row);
    min-height: 2.75rem;
    padding: var(--console-gap);
    --radius-control-sm: max(var(--radius-floor), var(--radius-panel) - var(--console-gap));
    border-bottom: 1px solid var(--console-edge);
  }
  .tools {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
  }
  .tools > :global(*) {
    flex-shrink: 0;
  }
  .stage {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    padding: var(--space-3);
    overflow: hidden;
  }
  .notice {
    position: absolute;
    right: 0;
    bottom: var(--space-6);
    left: 0;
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
  @container console (width < 26rem) {
    .bar--tools {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .tools > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
  @media (max-width: 640px) {
    .bar--tools {
      flex-wrap: wrap;
    }
    .bar--tools .tools {
      flex: 1 0 100%;
      min-width: 0;
    }
    .bar--tools .tools > :global(:first-child) {
      flex: 0 1 auto;
      min-width: 0;
      margin-right: auto;
    }
  }
</style>
