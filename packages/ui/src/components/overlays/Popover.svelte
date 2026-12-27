<script lang="ts">
  import './overlays.css';
  import { Popover } from 'melt/builders';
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

  const isOpen = $derived(open);

  const lock = new PlacementLock(
    () => placement,
    () => open
  );

  const popover: Popover = new Popover({
    open: () => isOpen,
    onOpenChange: (next) => (open = next),
    sameWidth: false,
    floatingConfig: () => lock.config(),
    focus: {
      onOpen: () =>
        body?.querySelector<HTMLElement>('[data-autofocus]') ?? `#${popover.ids.popover}`
    }
  });

  function onkeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
    if (typeof rest.onkeydown === 'function') rest.onkeydown(e);
    if (body && body.scrollHeight > body.clientHeight + 1) scrollKeys(e, body);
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
    {@attach !rest.role ? scrollStop : undefined}
  >
    {@render children({ close })}
  </div>
</div>
