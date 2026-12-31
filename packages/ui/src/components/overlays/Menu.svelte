<script lang="ts">
  import './overlays.css';
  import { Popover } from 'melt/builders';
  import { ownIds } from './own-ids';
  import { setContext } from 'svelte';
  import type { MenuProps } from '../../contracts';
  import { tabbables } from './focus';
  import { floatMotion } from './motion.svelte';
  import { focusInPlace, PlacementLock } from './placement.svelte';

  let {
    placement = 'bottom-end',
    open = $bindable(false),
    sameWidth = false,
    size = 'md',
    width = undefined,
    inside,
    trigger,
    children,
    label = undefined,
    class: className = ''
  }: MenuProps = $props();

  const ITEM = '[role^="menuitem"]:not(:disabled):not([aria-disabled="true"])';

  let opened = $state(false);
  let nav = $state<'keys' | 'pointer'>('pointer');
  let panel = $state<HTMLElement | null>(null);
  let byKeyboard = $state(false);
  let moved = $state.raw<HTMLElement | null>(null);

  const isOpen = $derived(open);

  const lock = new PlacementLock(
    () => placement,
    () => open
  );

  const uid = $props.id();
  const popover = new Popover({
    open: () => isOpen,
    onOpenChange: (next) => (open = next),
    sameWidth: false,
    closeOnOutsideClick: (target: Element | Window | Document) => !inside?.(target),
    floatingConfig: () => lock.config(),
    focus: {
      onOpen: () => null
    }
  });
  popover.ids = ownIds(popover.ids, uid);

  const landing = focusInPlace(
    () => open,
    (root) => moved ?? (byKeyboard ? (items(root)[0] ?? root) : root)
  );

  const triggerProps = $derived({
    ...popover.trigger,
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    onclick: (e: MouseEvent) => {
      byKeyboard = e.detail === 0;
      if (byKeyboard) nav = 'keys';
      popover.trigger.onclick(e);
    },
    onkeydown: (e: KeyboardEvent) => {
      if (open || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
      e.preventDefault();
      byKeyboard = true;
      nav = 'keys';
      open = true;
    }
  });

  $effect.pre(() => {
    if (open) opened = true;
    else {
      byKeyboard = false;
      moved = null;
    }
  });

  setContext('ui-menu', {
    close: () => {
      open = false;
    }
  });

  function items(root: HTMLElement) {
    return [...root.querySelectorAll<HTMLElement>(ITEM)];
  }

  function cycle(e: KeyboardEvent, root: HTMLElement) {
    const fields = new Set(tabbables(root));
    const stops = [...root.querySelectorAll<HTMLElement>('*')].filter(
      (el) => el.matches(ITEM) || fields.has(el)
    );
    e.preventDefault();
    nav = 'keys';
    if (stops.length === 0) return;
    const at = stops.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey ? (at <= 0 ? stops.length - 1 : at - 1) : (at + 1) % stops.length;
    stops[next].focus();
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented) return;
    const root = e.currentTarget as HTMLElement;
    if (e.key === 'Tab') {
      cycle(e, root);
      return;
    }
    if ((e.target as HTMLElement).closest('input, textarea, select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const list = items(root);
    if (list.length === 0) return;
    const at = list.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % list.length;
    else if (e.key === 'ArrowUp')
      next = at < 0 ? list.length - 1 : (at - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      const key = e.key.toLowerCase();
      const order = [...list.slice(at + 1), ...list.slice(0, at + 1)];
      const hit = order.find((el) => el.textContent?.trim().toLowerCase().startsWith(key));
      if (hit) next = list.indexOf(hit);
    }
    if (next < 0) return;
    e.preventDefault();
    nav = 'keys';
    list[next].focus({ preventScroll: false });
  }

  function onfocusin(e: FocusEvent) {
    if (open && e.target !== panel) moved = e.target as HTMLElement;
  }

  function onpointermove(e: PointerEvent) {
    nav = 'pointer';
    const item = (e.target as Element).closest<HTMLElement>(ITEM);
    if (item && document.activeElement !== item) item.focus({ preventScroll: true });
  }

  function onpointerleave(e: PointerEvent) {
    const root = e.currentTarget as HTMLElement;
    const active = document.activeElement;
    if (active?.matches('input, textarea, select')) return;
    if (root.contains(active) && active !== root) root.focus({ preventScroll: true });
  }

  const style = $derived(
    [popover.content.style, width ? `width: ${width}px; min-width: 0` : '']
      .filter(Boolean)
      .join('; ')
  );
</script>

{@render trigger(triggerProps, open)}
<div
  bind:this={panel}
  {...popover.content}
  {@attach lock.attach}
  {@attach landing}
  {style}
  class="ui-menu ui-grow ui-menu--{size}{sameWidth && !width ? ' ui-popover--match' : ''}{className
    ? ` ${className}`
    : ''}"
  role="menu"
  aria-label={label}
  data-nav={nav}
  onclick={(e: MouseEvent) => e.stopPropagation()}
  {onkeydown}
  {onfocusin}
  {onpointermove}
  {onpointerleave}
  data-material="regular"
  {@attach floatMotion(() => open, { kind: 'menu', trigger: () => popover.triggerEl })}
>
  <div class="ui-float-body" role="none">
    {#if open || opened}
      {@render children()}
    {/if}
  </div>
</div>
