<script lang="ts">
  import type { ToastPosition } from '../../contracts';
  import { tabbables } from './focus';
  import ToastItem from './ToastItem.svelte';
  import { takenRoom } from './room.svelte';
  import { isTextField, matchesShortcut, typesText } from './keys';
  import {
    TOAST_GAP,
    TOAST_HEIGHT,
    TOAST_LIMIT,
    TOAST_WIDTH,
    createTouchOrder,
    stackToasts
  } from './stack';
  import { DEFAULT_POSITION, toasts } from './toast';
  import type { Toast, ToastViewportProps } from './types';

  let {
    store = toasts,
    look = 'capsule',
    label = 'Notifications',
    shortcut = 'F8',
    urgent = ['error'],
    stacked = true
  }: ToastViewportProps = $props();

  const POSITIONS: ToastPosition[] = [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right'
  ];

  const EDGE = 12;
  const LINGER = 300;

  let region = $state<HTMLElement>();
  let hovered = $state<ToastPosition | null>(null);
  let focused = $state<ToastPosition | null>(null);
  let touched = $state<ToastPosition | null>(null);
  let origin: HTMLElement | null = null;
  let jumped = false;
  let leaving: ReturnType<typeof setTimeout> | undefined;

  const groups = $derived.by(() => {
    const map = new Map<ToastPosition, Toast[]>();
    for (const t of $store) {
      const pos = t.position ?? DEFAULT_POSITION;
      map.set(pos, [...(map.get(pos) ?? []), t]);
    }
    return map;
  });

  const orderTouches = createTouchOrder();
  const touchedAt = $derived(orderTouches($store));
  const heights = $state<Record<string, number>>({});
  const widths = $state<Record<string, number>>({});
  const opened = (pos: ToastPosition) => hovered === pos || focused === pos || touched === pos;
  let windowHeight = $state(0);
  const roomFor = $derived(
    Math.max(TOAST_LIMIT, Math.floor((windowHeight - EDGE * 2) / (TOAST_HEIGHT + TOAST_GAP)))
  );
  const places = $derived(
    new Map(
      [...groups].flatMap(([pos, list]) => [
        ...stackToasts(
          list,
          touchedAt,
          (id) => heights[id],
          opened(pos) ? roomFor : TOAST_LIMIT,
          !stacked || opened(pos)
        )
      ])
    )
  );

  const covers = $derived(
    new Map(
      [...groups].map(([pos, list]) => {
        const front = list.findLast((toast) => {
          const place = places.get(toast.id);
          return !toast.exiting && !place?.tucked && place?.depth === 0;
        });
        return [pos, front && widths[front.id]];
      })
    )
  );

  const waiting = $derived(
    [...places]
      .filter(([, place]) => place.tucked)
      .map(([id]) => id)
      .join(' ')
  );

  const held = $derived(hovered !== null || focused !== null || touched !== null);

  $effect.pre(() => {
    if (hovered && !groups.has(hovered)) hovered = null;
    if (focused && !groups.has(focused)) focused = null;
    if (touched && !groups.has(touched)) touched = null;
  });

  $effect(() => {
    if (!held) return;
    const { pause, resume } = store;
    pause();
    return resume;
  });

  $effect(() => {
    if (!touched) return;
    const pos = touched;
    const outside = (e: PointerEvent) => {
      const inside = region?.querySelector(`[data-position='${pos}']`);
      if (!inside?.contains(e.target as Node)) touched = null;
    };
    window.addEventListener('pointerdown', outside, true);
    return () => window.removeEventListener('pointerdown', outside, true);
  });

  function onenter(e: PointerEvent, pos: ToastPosition) {
    if (e.pointerType === 'touch') return;
    clearTimeout(leaving);
    hovered = pos;
  }

  function onleave() {
    clearTimeout(leaving);
    leaving = setTimeout(() => (hovered = null), LINGER);
  }

  function ontap(e: MouseEvent, pos: ToastPosition) {
    if ((e as PointerEvent).pointerType !== 'touch') return;
    if (!(e.target as Element).closest('button')) touched = pos;
  }

  $effect(() => {
    store.hold?.(waiting ? waiting.split(' ') : []);
  });

  $effect(() => {
    const { hold } = store;
    return () => {
      clearTimeout(leaving);
      hold?.([]);
    };
  });

  function onfocusin(e: FocusEvent, pos: ToastPosition) {
    focused = pos;
    const from = e.relatedTarget as HTMLElement | null;
    if (!from || !region?.contains(from)) origin = from;
  }

  function onfocusout(e: FocusEvent) {
    const { currentTarget, relatedTarget } = e;
    if ((currentTarget as HTMLElement).contains(relatedTarget as Node | null)) return;
    focused = null;
    if (!region?.contains(relatedTarget as Node | null)) jumped = false;
  }

  function goBack(e: KeyboardEvent) {
    if (!origin?.isConnected) return;
    e.preventDefault();
    origin.focus({ preventScroll: true });
  }

  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented || e.isComposing) return;
    if (e.key === 'Escape') goBack(e);
    if (e.key !== 'Tab' || !jumped || !region) return;
    const stops = tabbables(region);
    const edge = e.shiftKey ? stops[0] : stops.at(-1);
    if (!edge || edge === document.activeElement) goBack(e);
  }

  function newest(selector: string) {
    const live = `.toast:not([data-exiting], [data-tucked])${selector}`;
    return [...(region?.querySelectorAll<HTMLElement>(live) ?? [])].at(-1);
  }

  function release() {
    const active = document.activeElement as HTMLElement | null;
    const next = active?.matches(':focus-visible') ? newest(' button') : undefined;
    const target = next ?? (origin?.isConnected ? origin : null);
    if (target) target.focus({ preventScroll: true });
    else active?.blur();
  }

  function onwindowkeydown(e: KeyboardEvent) {
    if (!shortcut || e.defaultPrevented || e.repeat || !matchesShortcut(e, shortcut)) return;
    if (typesText(shortcut) && isTextField(e.target)) return;
    const target = newest(' button') ?? newest('');
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    jumped = true;
  }
</script>

<svelte:window onkeydown={onwindowkeydown} bind:innerHeight={windowHeight} />

<div
  bind:this={region}
  role="region"
  aria-label={label}
  aria-live="polite"
  aria-relevant="additions text"
  aria-keyshortcuts={shortcut || undefined}
>
  {#each POSITIONS as pos (pos)}
    {@const list = groups.get(pos)}
    {#if list?.length}
      <div
        class="viewport"
        role="presentation"
        data-position={pos}
        style:--island-room={pos.startsWith('top') && takenRoom() ? `${takenRoom()}px` : undefined}
        onpointerenter={(e) => onenter(e, pos)}
        onclick={(e) => ontap(e, pos)}
        onpointerleave={onleave}
        onfocusin={(e) => onfocusin(e, pos)}
        {onfocusout}
        {onkeydown}
      >
        {#if opened(pos)}
          {#each list as toast (toast.id)}
            {@const place = places.get(toast.id)}
            {#if place && !place.tucked && !toast.exiting}
              <span
                class="slot"
                data-edge={pos.startsWith('top') ? 'bottom' : 'top'}
                data-align={pos.endsWith('left')
                  ? 'left'
                  : pos.endsWith('center')
                    ? 'center'
                    : 'right'}
                style:--offset="{place.offset}px"
                style:--h="{(heights[toast.id] ?? TOAST_HEIGHT) + TOAST_GAP}px"
                style:--w="{TOAST_WIDTH}px"
              ></span>
            {/if}
          {/each}
        {/if}
        {#each list as toast (toast.id)}
          <ToastItem
            {toast}
            {store}
            {look}
            expand={pos.startsWith('top') ? 'bottom' : 'top'}
            align={pos.endsWith('left') ? 'left' : pos.endsWith('center') ? 'center' : 'right'}
            stackHovered={opened(pos)}
            urgent={urgent.includes(toast.color)}
            offset={places.get(toast.id)?.offset}
            tucked={places.get(toast.id)?.tucked}
            depth={places.get(toast.id)?.depth}
            leaves={places.get(toast.id)?.leaves}
            cover={covers.get(pos)}
            onwidth={(width) => (widths[toast.id] = width)}
            onheight={(height) => (heights[toast.id] = height)}
            ongone={() => {
              delete heights[toast.id];
              delete widths[toast.id];
            }}
            onrelease={release}
          />
        {/each}
      </div>
    {/if}
  {/each}
</div>

<style>
  .viewport {
    --edge: 0.75rem;
    position: fixed;
    z-index: var(--z-toast);
    isolation: isolate;
    width: 0;
    height: 0;
    pointer-events: none;
  }
  .slot {
    position: absolute;
    width: min(var(--w), 100vw - var(--edge) * 2);
    height: var(--h);
    pointer-events: auto;
    translate: 0 calc(var(--offset) * var(--away));
  }
  .slot[data-edge='top'] {
    --away: -1;
    bottom: 0;
  }
  .slot[data-edge='bottom'] {
    --away: 1;
    top: 0;
  }
  .slot[data-align='left'] {
    left: 0;
  }
  .slot[data-align='center'] {
    left: calc(min(var(--w), 100vw - var(--edge) * 2) / -2);
  }
  .slot[data-align='right'] {
    right: 0;
  }
  .viewport[data-position^='top'] {
    top: var(--edge);
    transform: translateY(min(var(--island-room, 0px), 100dvh - 6rem));
    transition: transform calc(var(--spring-bounce-duration) * var(--motion-move))
      var(--spring-bounce);
  }
  .viewport[data-position^='bottom'] {
    bottom: var(--edge);
  }
  .viewport[data-position$='left'] {
    left: var(--edge);
  }
  .viewport[data-position$='right'] {
    right: var(--edge);
  }
  .viewport[data-position$='center'] {
    left: 50%;
  }
</style>
