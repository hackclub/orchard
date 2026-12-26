<script lang="ts">
  import { ui } from '../../config.svelte';
  import type { ToastPosition } from '../../contracts';
  import { tabbables } from './focus';
  import ToastItem from './ToastItem.svelte';
  import { isTextField, matchesShortcut, typesText } from './keys';
  import { DEFAULT_POSITION, toasts } from './toast';
  import type { Toast, ToastViewportProps } from './types';

  let {
    store = toasts,
    look = 'capsule',
    label = 'Notifications',
    shortcut = 'F8',
    urgent = []
  }: ToastViewportProps = $props();

  const POSITIONS: ToastPosition[] = [
    'top-left',
    'top-center',
    'top-right',
    'bottom-left',
    'bottom-center',
    'bottom-right'
  ];

  let region = $state<HTMLElement>();
  let hovered = $state<ToastPosition | null>(null);
  let focused = $state<ToastPosition | null>(null);
  let origin: HTMLElement | null = null;
  let jumped = false;

  const groups = $derived.by(() => {
    const map = new Map<ToastPosition, Toast[]>();
    for (const t of $store) {
      const pos = t.position ?? DEFAULT_POSITION;
      map.set(pos, [...(map.get(pos) ?? []), t]);
    }
    return map;
  });

  const held = $derived(hovered !== null || focused !== null);

  $effect.pre(() => {
    if (hovered && !groups.has(hovered)) hovered = null;
    if (focused && !groups.has(focused)) focused = null;
  });

  $effect(() => {
    if (!held) return;
    const { pause, resume } = store;
    pause();
    return resume;
  });

  function onfocusin(e: FocusEvent, pos: ToastPosition) {
    if (!ui.refined) return;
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
    if (!ui.refined || e.defaultPrevented || e.isComposing) return;
    if (e.key === 'Escape') goBack(e);
    if (e.key !== 'Tab' || !jumped || !region) return;
    const stops = tabbables(region);
    const edge = e.shiftKey ? stops[0] : stops.at(-1);
    if (!edge || edge === document.activeElement) goBack(e);
  }

  function newest(selector: string) {
    const live = `.toast:not([data-exiting])${selector}`;
    return [...(region?.querySelectorAll<HTMLElement>(live) ?? [])].at(-1);
  }

  function release() {
    if (!ui.refined) return;
    const active = document.activeElement as HTMLElement | null;
    const next = active?.matches(':focus-visible') ? newest(' button') : undefined;
    const target = next ?? (origin?.isConnected ? origin : null);
    if (target) target.focus({ preventScroll: true });
    else active?.blur();
  }

  function onwindowkeydown(e: KeyboardEvent) {
    if (!ui.refined || !shortcut || e.defaultPrevented || e.repeat || !matchesShortcut(e, shortcut))
      return;
    if (typesText(shortcut) && isTextField(e.target)) return;
    const target = newest(' button') ?? newest('');
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    jumped = true;
  }
</script>

<svelte:window onkeydown={onwindowkeydown} />

<div
  bind:this={region}
  role="region"
  aria-label={label}
  aria-live="polite"
  aria-relevant="additions text"
  aria-keyshortcuts={(ui.refined && shortcut) || undefined}
>
  {#each POSITIONS as pos (pos)}
    {@const list = groups.get(pos)}
    {#if list?.length}
      <div
        class="viewport"
        role="presentation"
        data-position={pos}
        onpointerenter={() => (hovered = pos)}
        onpointerleave={() => (hovered = null)}
        onfocusin={(e) => onfocusin(e, pos)}
        {onfocusout}
        {onkeydown}
      >
        {#each list as toast (toast.id)}
          <ToastItem
            {toast}
            {store}
            {look}
            expand={pos.startsWith('top') ? 'bottom' : 'top'}
            align={pos.endsWith('left') ? 'left' : pos.endsWith('center') ? 'center' : 'right'}
            stackHovered={hovered === pos || focused === pos}
            urgent={urgent.includes(toast.color)}
            onrelease={release}
          />
        {/each}
      </div>
    {/if}
  {/each}
</div>

<style>
  .viewport {
    position: fixed;
    z-index: var(--z-toast);
    isolation: isolate;
    will-change: transform;
    display: flex;
    gap: 0.75rem;
    padding: 0.75rem;
    max-width: calc(100vw - 1.5rem);
    pointer-events: none;
  }
  .viewport[data-position^='top'] {
    top: 0;
    flex-direction: column-reverse;
  }
  .viewport[data-position^='bottom'] {
    bottom: 0;
    flex-direction: column;
  }
  .viewport[data-position$='left'] {
    left: 0;
    align-items: flex-start;
  }
  .viewport[data-position$='right'] {
    right: 0;
    align-items: flex-end;
  }
  .viewport[data-position$='center'] {
    left: 50%;
    align-items: center;
    transform: translateX(-50%);
  }
</style>
