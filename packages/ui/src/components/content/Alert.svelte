<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from '@lucide/svelte';
  import { lift } from '../../motion/index';
  import type { AlertProps } from '../../contracts';
  import { midway, presence } from '../lists/motion.svelte';
  import { flowing, flowIn, flowOut } from './flow';
  import { tip } from '../overlays/tip.svelte';

  let {
    tone = 'info',
    title = undefined,
    icon = undefined,
    actions = undefined,
    children = undefined,
    dismissible = false,
    ondismiss = undefined,
    class: className = ''
  }: AlertProps = $props();

  const DEFAULT_ICONS = {
    error: CircleAlert,
    warning: TriangleAlert,
    info: Info,
    success: CircleCheck
  } as const;
  const DefaultIcon = $derived(DEFAULT_ICONS[tone]);

  const identity = $derived(`${tone}:${title ?? ''}`);
  let dismissed = $state<string | null>(null);

  function dismiss() {
    dismissed = identity;
    ondismiss?.();
  }

  const alone = (node: HTMLElement) => flowing(node) || node.parentElement?.childElementCount === 1;
  const enter = (node: HTMLElement) =>
    alone(node) && !midway(node) ? flowIn(node) : presence(node, {}, { direction: 'in' });
  const leave = (node: HTMLElement) =>
    flowing(node) ? flowOut(node) : presence(node, {}, { direction: 'out' });
</script>

{@render (dismissed === identity ? nothing : notice)()}

{#snippet nothing()}{/snippet}

{#snippet notice()}
  <div
    class="notice notice--{tone} {className}"
    class:notice--tall={!!title && !!children}
    data-surface={title && children ? 'card' : 'strip'}
    role={tone === 'error' ? 'alert' : 'status'}
    in:enter
    out:leave
  >
    <div class="main">
      {@render message()}
      {#if dismissible && !actions}{@render close()}{/if}
    </div>
    {#if actions}<div class="actions">{@render actions()}</div>{/if}
    {#if dismissible && actions}{@render close()}{/if}
  </div>
{/snippet}

{#snippet message()}
  <span class="icon" aria-hidden="true">
    {#if icon}{@render icon()}{:else}<Icon icon={DefaultIcon} text="body" />{/if}
  </span>
  <div class="content">
    {#if title}<p class="title">{title}</p>{/if}
    {#if children}<div class="body">{@render children()}</div>{/if}
  </div>
{/snippet}

{#snippet close()}
  <button
    type="button"
    class="dismiss"
    aria-label="Dismiss"
    {@attach tip('Dismiss')}
    onclick={dismiss}
    {@attach lift('control')}
  >
    <Icon icon={X} text="body" />
  </button>
{/snippet}

<style>
  .notice {
    --notice-r: var(--radius-strip);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    --notice-gap: calc(var(--space-2) + var(--space-1) / 2);
    gap: var(--gap-row) var(--notice-gap);
    padding: var(--inset-strip);
    border-radius: var(--notice-r);
    corner-shape: var(--corner-capsule);
    background: var(--tone-bg);
    color: var(--text-default);
    transition:
      background-color var(--fade-color) var(--curve-out),
      box-shadow var(--fade-color) var(--curve-out);
  }
  .notice--tall {
    --notice-r: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .notice--info {
    --tone-bg: var(--blue-2);
    --tone-border: var(--blue-4);
    --tone-fg: var(--blue-9);
  }
  .notice--success {
    --tone-bg: var(--green-2);
    --tone-border: var(--green-4);
    --tone-fg: var(--green-9);
  }
  .notice--warning {
    --tone-bg: var(--amber-2);
    --tone-border: var(--amber-4);
    --tone-fg: var(--amber-9);
  }
  .notice--error {
    --tone-bg: var(--red-2);
    --tone-border: var(--red-4);
    --tone-fg: var(--red-9);
  }
  .main {
    display: flex;
    flex: 1 1 14rem;
    align-items: flex-start;
    align-self: flex-start;
    gap: var(--notice-gap);
    min-width: 0;
  }
  .icon {
    display: flex;
    flex-shrink: 0;
    margin-top: calc(0.5cap - var(--space-2));
    color: var(--tone-fg);
    font-size: var(--text-body);
  }
  .content {
    display: flex;
    flex: 1 1 12rem;
    flex-direction: column;
    gap: var(--gap-related);
    min-width: 0;
    font-size: var(--text-body);
    line-height: var(--lh-body);
    overflow-wrap: anywhere;
  }
  .title,
  .body {
    text-box: trim-both cap alphabetic;
  }
  .title {
    font-weight: var(--weight-semibold);
  }
  .body {
    color: var(--text-muted);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--gap-related);
    min-width: 0;
  }
  .dismiss {
    --lift-shadow: none;
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: var(--control-sm);
    height: var(--control-sm);
    margin: calc(var(--space-2) * -1);
    padding: 0;
    border: 0;
    background: none;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    color: var(--text-muted);
    cursor: pointer;
    --motion-also: background-color var(--fade-color) var(--curve-out);
  }
  .actions + .dismiss {
    margin-left: 0;
  }
  @media (hover: hover) and (pointer: fine) {
    .dismiss:hover {
      background: var(--float-hover);
      color: var(--text-default);
    }
  }
  .dismiss:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
</style>
