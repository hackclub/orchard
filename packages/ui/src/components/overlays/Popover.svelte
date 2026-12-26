<script lang="ts">
  import './overlays.css';
  import { Popover } from 'melt/builders';
  import { ui } from '../../config.svelte';
  import type { PopoverProps } from '../../contracts';
  import { floatMotion } from './motion.svelte';
  import { PlacementLock, originOf } from './placement.svelte';
  import { scrollKeys, scrollStop } from './scroll';

  let {
    placement = 'bottom-start',
    open = $bindable(false),
    sameWidth = false,
    class: className = '',
    trigger,
    children,
    label = undefined,
    ...rest
  }: PopoverProps = $props();

  let body = $state<HTMLElement>();

  const lock = new PlacementLock(
    () => placement,
    () => open
  );

  const popover = new Popover({
    open: () => open,
    onOpenChange: (next) => (open = next),
    sameWidth: false,
    floatingConfig: () => lock.config()
  });

  function onkeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
    if (typeof rest.onkeydown === 'function') rest.onkeydown(e);
    if (ui.refined && body && body.scrollHeight > body.clientHeight + 1) scrollKeys(e, body);
  }

  const close = () => {
    open = false;
  };

  const style = $derived(
    [popover.content.style, `transform-origin: ${originOf(placement)}`, rest.style]
      .filter(Boolean)
      .join('; ')
  );
</script>

{@render trigger(
  { ...popover.trigger, 'aria-haspopup': rest.role ?? 'dialog', 'aria-expanded': open },
  open
)}
<div
  {...popover.content}
  {@attach lock.attach}
  role={label ? 'dialog' : undefined}
  aria-label={label}
  {...rest}
  {onkeydown}
  {style}
  class="ui-popover{sameWidth ? ' ui-popover--match' : ''}{className ? ` ${className}` : ''}"
  {@attach floatMotion(() => open)}
>
  <div
    bind:this={body}
    class="ui-float-body ui-scroll-body"
    {@attach ui.refined && !rest.role ? scrollStop : undefined}
  >
    {@render children({ close })}
  </div>
</div>
