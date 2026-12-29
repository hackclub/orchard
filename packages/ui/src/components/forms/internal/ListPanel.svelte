<script lang="ts">
  import '../../overlays/overlays.css';
  import './controls.css';
  import './list.css';
  import { Popover } from 'melt/builders';
  import { ownIds } from '../../overlays/own-ids';
  import { untrack, type Snippet } from 'svelte';
  import type { Placement, Size } from '../../../contracts';
  import { grow } from '../../../motion/index';
  import { PlacementLock } from '../../overlays/placement.svelte';
  import { floating } from './floating';
  import { presence } from './presence.svelte';

  let {
    open = $bindable(false),
    placement = 'bottom-start',
    size = 'md',
    sameWidth = true,
    width = undefined,
    many = false,
    class: className = '',
    trigger,
    children,
    ...rest
  }: {
    open?: boolean;
    placement?: Placement;
    size?: Size;
    sameWidth?: boolean;
    width?: string;
    many?: boolean;
    class?: string;
    trigger: Snippet<[Record<string, unknown>, boolean]>;
    children: Snippet<[{ close: () => void }]>;
    [key: string]: unknown;
  } = $props();

  let panel = $state<HTMLElement>();
  const isOpen = $derived(open);
  const lock = new PlacementLock(
    () => placement,
    () => open
  );

  const uid = $props.id();
  const popover: Popover = new Popover({
    open: () => isOpen,
    onOpenChange: (next) => (open = next),
    forceVisible: () => shown.current(),
    sameWidth: false,
    floatingConfig: () => floating(lock),
    focus: {
      onOpen: () => landing()
    }
  });
  popover.ids = ownIds(popover.ids, uid);

  const shown = presence(() => isOpen);
  const landing = () => panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
  const focusOnOpen = () => {
    $effect(() => {
      if (isOpen) untrack(landing)?.focus({ preventScroll: true });
    });
  };
  const close = () => {
    open = false;
  };
</script>

{@render trigger(
  { ...popover.trigger, 'aria-haspopup': rest.role ?? 'dialog', 'aria-expanded': open },
  open
)}
<div
  {...popover.content}
  bind:this={panel}
  {@attach lock.attach}
  {...rest}
  style={[popover.content.style, width && `width: ${width}`].filter(Boolean).join('; ')}
  class="ui-surface ui-list ui-control ui-control--{size} {className}"
  class:ui-list--match={sameWidth && !width}
  data-material="regular"
  data-many={many || undefined}
  {@attach grow({
    open: () => isOpen,
    trigger: () => popover.triggerEl,
    kind: 'menu',
    onclosed: shown.closed
  })}
  {@attach focusOnOpen}
>
  <div class="ui-list-body">{@render children({ close })}</div>
</div>
