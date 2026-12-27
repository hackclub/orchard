<script lang="ts">
  import { Tooltip } from 'melt/builders';
  import type { Snippet } from 'svelte';
  import { ui } from '../../../config.svelte';
  import type { Placement } from '../../../contracts';
  import Kbd from '../Kbd.svelte';

  let {
    text,
    shortcut = undefined,
    placement = 'top',
    block = false,
    children
  }: {
    text: string;
    shortcut?: string;
    placement?: Placement;
    block?: boolean;
    children: Snippet<[string]>;
  } = $props();

  const tip = new Tooltip({
    openDelay: 450,
    closeDelay: 0,
    disableHoverableContent: true,
    floatingConfig: () => ({ computePosition: { placement }, offset: { mainAxis: 6 } })
  });

  function focusin(e: FocusEvent) {
    if (ui.refined && e.target instanceof Element && e.target.matches(':focus-visible'))
      tip.trigger.onfocus();
  }
</script>

<span
  {...tip.trigger}
  class="anchor"
  class:anchor--block={block}
  aria-describedby={undefined}
  onfocusin={focusin}
  onfocusout={() => tip.trigger.onblur()}>{@render children(tip.ids.content)}</span
>
<span {...tip.content} class="tip"
  >{text}{#if shortcut}<Kbd keys={shortcut} />{/if}</span
>

<style>
  .anchor {
    display: inline-flex;
    min-width: 0;
    max-width: 100%;
  }
  .anchor--block {
    display: block;
  }
  .tip {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    max-width: min(18rem, calc(100vw - var(--space-8)));
    margin: 0;
    padding: calc(var(--space-1) * 1.25) var(--space-2);
    border: none;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--neutral-10);
    color: var(--neutral-app);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: var(--lh-caption);
    overflow-wrap: anywhere;
    text-align: start;
    white-space: normal;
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
  .tip:not(:popover-open) {
    display: none;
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
  @starting-style {
    .tip:popover-open {
      opacity: 0;
      transform: scale(0.96);
    }
  }
</style>
