<script lang="ts">
  import { Tooltip } from 'melt/builders';
  import { ui } from '../../config.svelte';
  import type { TooltipProps } from '../../contracts';
  import { shortcutCaps } from './keys';

  let {
    text,
    placement = 'top',
    shortcut = undefined,
    delay = 450,
    children
  }: TooltipProps = $props();

  const tip = new Tooltip({
    openDelay: () => delay,
    closeDelay: 0,
    disableHoverableContent: true,
    floatingConfig: () => ({
      computePosition: { placement },
      offset: { mainAxis: 6 },
      ...(ui.refined && { shift: { padding: 8 } })
    })
  });

  let host = $state<HTMLElement>();

  function handleFocusIn(event: FocusEvent) {
    if (!ui.refined) return;
    const target = event.target as HTMLElement;
    const inside = target.closest('[popover], dialog') === host?.closest('[popover], dialog');
    tip.open = inside && target.matches(':focus-visible');
  }
</script>

<span class="trigger" {...tip.trigger} bind:this={host} onfocusin={handleFocusIn}
  >{@render children()}</span
>
<div class="tip" {...tip.content}>
  {text}
  {#if shortcut && ui.refined}
    <span class="keys">
      {#each shortcutCaps(shortcut) as key, i (i)}<kbd class="cap">{key}</kbd>{/each}
    </span>
  {:else if shortcut}<kbd class="kbd">{shortcut}</kbd>{/if}
</div>

<style>
  .trigger {
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
  }
  .tip {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    max-width: 18rem;
    overflow-wrap: anywhere;
    white-space: normal;
    text-align: start;
    margin: 0;
    padding: 0.3125rem 0.5rem;
    border: none;
    border-radius: calc(var(--radius-xs) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--neutral-10);
    color: var(--neutral-app);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: var(--weight-medium);
    box-shadow: var(--shadow-floating);
    pointer-events: none;
    opacity: 0;
    transform: scale(0.96);
    transition:
      opacity var(--fade-out) var(--curve-in),
      transform var(--spring-settle-duration) var(--spring-settle),
      display var(--fade-out) allow-discrete,
      overlay var(--fade-out) allow-discrete;
  }
  .tip:popover-open {
    opacity: 1;
    transform: none;
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform var(--spring-snap-duration) var(--spring-snap),
      display var(--fade-in) allow-discrete,
      overlay var(--fade-in) allow-discrete;
  }
  .tip:not(:popover-open) {
    display: none;
  }
  @starting-style {
    .tip:popover-open {
      opacity: 0;
      transform: scale(0.96);
    }
  }
  .keys {
    display: inline-flex;
    flex-shrink: 0;
    gap: 0.125rem;
    margin-right: -0.125rem;
  }
  .kbd {
    color: color-mix(in oklab, var(--neutral-app) 60%, transparent);
    font-family: inherit;
  }
  .cap {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1rem;
    height: 1rem;
    padding: 0 0.1875rem;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: color-mix(in oklab, var(--neutral-app) 16%, transparent);
    color: color-mix(in oklab, var(--neutral-app) 78%, transparent);
    font-family: inherit;
    line-height: 1;
  }
</style>
