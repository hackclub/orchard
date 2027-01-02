<script lang="ts">
  import './overlays.css';
  import { Popover } from 'melt/builders';
  import { ownIds } from './own-ids';
  import type { PopoverProps } from '../../contracts';
  import { floatMotion } from './motion.svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { focusInPlace, PlacementLock } from './placement.svelte';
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
  let panel = $state<HTMLElement>();
  let nested = $state(false);

  const narrow = new MediaQuery('width < 48rem');
  const list = $derived(rest.role === 'listbox' || rest.role === 'menu');
  const docked = $derived(!list && narrow.current && !nested);

  $effect(() => {
    if (open) nested = !!panel?.parentElement?.closest('dialog, [popover]');
  });

  let fit = $state('');

  $effect(() => {
    const screen = window.visualViewport;
    if (!docked || !open || !screen) {
      fit = '';
      return;
    }
    const read = () => {
      const below = window.innerHeight - screen.offsetTop - screen.height;
      fit = `--vv-height: ${screen.height}px; --vv-bottom: ${Math.max(0, below)}px`;
    };
    read();
    screen.addEventListener('resize', read);
    screen.addEventListener('scroll', read);
    return () => {
      screen.removeEventListener('resize', read);
      screen.removeEventListener('scroll', read);
    };
  });

  const isOpen = $derived(open);

  const lock = new PlacementLock(
    () => placement,
    () => open
  );

  const uid = $props.id();
  const popover: Popover = new Popover({
    open: () => isOpen,
    onOpenChange: (next) => (open = next),
    sameWidth: false,
    floatingConfig: () => lock.config(),
    focus: {
      onOpen: () => null
    }
  });
  popover.ids = ownIds(popover.ids, uid);

  const landing = focusInPlace(
    () => open,
    (root) => body?.querySelector<HTMLElement>('[data-autofocus]') ?? root
  );

  function onkeydown(e: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
    if (typeof rest.onkeydown === 'function') rest.onkeydown(e);
    if (body && body.scrollHeight > body.clientHeight + 1) scrollKeys(e, body);
  }

  const leaves = (props: { onfocusout: (event: FocusEvent) => void }) => ({
    onfocusout: (event: FocusEvent) => {
      if (open) props.onfocusout(event);
    }
  });

  const close = () => {
    open = false;
  };

  const style = $derived([popover.content.style, rest.style, fit].filter(Boolean).join('; '));
</script>

{@render trigger(
  {
    ...popover.trigger,
    ...leaves(popover.trigger),
    'aria-haspopup': rest.role ?? 'dialog',
    'aria-expanded': open
  },
  open
)}
<div class="ui-popover-scrim" data-open={open && docked ? '' : undefined}></div>
<div
  bind:this={panel}
  {...popover.content}
  {...leaves(popover.content)}
  {@attach lock.attach}
  {@attach landing}
  role={label ? 'dialog' : undefined}
  aria-label={label}
  {...rest}
  {onkeydown}
  {style}
  data-material="regular"
  class="ui-popover ui-grow{sameWidth ? ' ui-popover--match' : ''}{docked
    ? ' ui-popover--docked'
    : ''}{className ? ` ${className}` : ''}"
  {@attach floatMotion(() => open, {
    kind: list ? 'menu' : 'popover',
    trigger: () => popover.triggerEl,
    edge: () => (docked ? 'bottom' : undefined)
  })}
>
  <div
    bind:this={body}
    class="ui-float-body ui-scroll-body"
    {@attach !rest.role ? scrollStop : undefined}
  >
    {@render children({ close })}
  </div>
</div>
