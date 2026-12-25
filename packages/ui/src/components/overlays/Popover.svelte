<script lang="ts">
  import './overlays.css';
  import { Popover } from 'melt/builders';
  import type { PopoverProps } from '../../contracts';
  import { floatMotion } from './motion.svelte';
  import { PlacementLock, originOf } from './placement.svelte';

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
  {style}
  class="ui-popover{sameWidth ? ' ui-popover--match' : ''}{className ? ` ${className}` : ''}"
  {@attach floatMotion(() => open)}
>
  <div class="ui-float-body">{@render children({ close })}</div>
</div>
