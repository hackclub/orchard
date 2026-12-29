<script lang="ts">
  import './list.css';
  import { Tooltip } from 'melt/builders';
  import { ownIds } from '../../overlays/own-ids';
  import type { Snippet } from 'svelte';
  import type { Placement } from '../../../contracts';
  import { grow } from '../../../motion/index';
  import Kbd from '../Kbd.svelte';
  import { presence } from './presence.svelte';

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

  let anchor = $state<HTMLElement>();

  const uid = $props.id();
  const tip = new Tooltip({
    openDelay: 500,
    forceVisible: () => shown.current(),
    closeDelay: 0,
    disableHoverableContent: true,
    floatingConfig: () => ({
      computePosition: { placement },
      offset: { mainAxis: 8 },
      shift: { padding: 8 }
    })
  });
  tip.ids = ownIds(tip.ids, uid);

  const shown = presence(() => tip.open);

  function focusin(e: FocusEvent) {
    if (e.target instanceof Element && e.target.matches(':focus-visible')) tip.trigger.onfocus();
  }
</script>

<span
  {...tip.trigger}
  bind:this={anchor}
  class="anchor"
  class:anchor--block={block}
  aria-describedby={undefined}
  onfocusin={focusin}
  onfocusout={() => tip.trigger.onblur()}>{@render children(tip.ids.content)}</span
>
<span
  {...tip.content}
  class="tip ui-surface"
  data-material="regular"
  {@attach grow({
    open: () => tip.open,
    trigger: () => anchor,
    kind: 'tooltip',
    onclosed: shown.closed
  })}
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
  .tip:popover-open {
    display: flex;
  }
  .tip {
    align-items: center;
    gap: var(--gap-related);
    max-width: min(18rem, calc(100vw - var(--space-4)));
    padding: calc(var(--space-1) + 1px) var(--space-2);
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    font-size: var(--text-footnote);
    font-weight: var(--weight-medium);
    line-height: var(--lh-footnote);
    overflow-wrap: anywhere;
    text-align: start;
    white-space: normal;
    pointer-events: none;
  }
</style>
