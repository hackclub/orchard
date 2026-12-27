<script lang="ts">
  import { Ellipsis } from 'lucide-svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import IconButton from '../forms/IconButton.svelte';
  import Menu from '../overlays/Menu.svelte';
  import MenuItem from '../overlays/MenuItem.svelte';
  import MenuSeparator from '../overlays/MenuSeparator.svelte';
  import { splitActions } from './split';
  import type { HoverActionsProps } from './types';

  let {
    actions = [],
    menu = undefined,
    label = 'Actions',
    menuLabel = 'More actions',
    layout = 'corner',
    pinned = false,
    class: className = ''
  }: HoverActionsProps = $props();

  const RADIUS = 48;
  const CHORD = 2;
  const LEAVE_GRACE = 280;

  const touch = new MediaQuery('hover: none', false);
  const parts = $derived(splitActions(actions, menu, touch.current));
  const inMenu = $derived(touch.current ? actions : parts.folded);
  let open = $state(false);

  function place(fromEnd: number) {
    if (layout === 'inline') return '0rem, 0rem';
    const angle = (fromEnd * CHORD) / RADIUS;
    const x = -RADIUS * Math.sin(angle);
    const y = -RADIUS * (1 - Math.cos(angle));
    return `${x.toFixed(3)}rem, ${y.toFixed(3)}rem`;
  }

  function closeOnLeave(root: HTMLElement) {
    const host = root.closest<HTMLElement>('[data-hover-host]') ?? root.parentElement;
    if (!host) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stay = () => clearTimeout(timer);
    const leave = (event: PointerEvent) => {
      stay();
      if (event.pointerType === 'touch') return;
      timer = setTimeout(() => {
        if (!host.matches(':hover') && !root.querySelector(':focus-visible')) open = false;
      }, LEAVE_GRACE);
    };
    host.addEventListener('pointerenter', stay);
    host.addEventListener('pointerleave', leave);
    return () => {
      stay();
      host.removeEventListener('pointerenter', stay);
      host.removeEventListener('pointerleave', leave);
    };
  }
</script>

{#if parts.count > 0}
  <div
    class="fan fan--{layout} {className}"
    class:fan--menu={parts.hasMenu}
    class:fan--pinned={pinned}
    role="group"
    aria-label={label}
    data-hover-actions
    {@attach closeOnLeave}
  >
    {#each parts.shown as action, i (action.label)}
      {@const fromEnd = parts.count - 1 - i}
      <span
        class="item item--quick"
        style:--place={place(fromEnd)}
        style:--k={fromEnd}
        style:--back={i}
      >
        <IconButton
          size="sm"
          icon={action.icon}
          label={action.label}
          href={action.href}
          disabled={action.disabled}
          onclick={action.onclick}
        />
      </span>
    {/each}
    {#if parts.hasMenu}
      <span
        class="item"
        style:--place={place(0)}
        style:--k={0}
        style:--back={parts.count - 1}
        class:item--open={open}
      >
        <Menu {label} bind:open>
          {#snippet trigger(props)}
            <IconButton size="sm" {...props} icon={Ellipsis} label={menuLabel} />
          {/snippet}
          {#each inMenu as action (action.label)}
            <MenuItem
              icon={action.icon}
              href={action.href}
              disabled={action.disabled}
              onclick={action.onclick}>{action.label}</MenuItem
            >
          {/each}
          {#if menu}
            {#if inMenu.length}<MenuSeparator />{/if}
            {@render menu()}
          {/if}
        </Menu>
      </span>
    {/if}
  </div>
{/if}

<style>
  .fan {
    --size: 1.75rem;
    pointer-events: none;
  }
  .fan--corner {
    position: absolute;
    top: var(--hover-actions-top, 0.75rem);
    right: var(--hover-actions-right, 0.75rem);
    z-index: 1;
    width: var(--size);
    height: var(--size);
  }
  .fan--inline {
    position: relative;
    z-index: 1;
    display: flex;
    flex-shrink: 0;
    gap: 0.25rem;
  }
  .item {
    display: grid;
    place-items: center;
    width: var(--size);
    height: var(--size);
    opacity: 0;
    transform: translate(0.5rem, -0.625rem) scale(0.82);
    transition:
      transform var(--spring-settle-duration) var(--spring-settle)
        calc(var(--back) * var(--fade-out) / 3),
      opacity var(--fade-out) var(--curve-in) calc(var(--back) * var(--fade-out) / 3);
  }
  .fan--corner .item {
    position: absolute;
    inset: 0;
    z-index: calc(var(--back) + 1);
  }
  .fan--inline .item {
    transform: translateX(0.5rem) scale(0.82);
  }
  .fan--pinned .item,
  :global([data-hover-host='pinned']) .item,
  :global([data-hover-host]:hover) .item,
  :global([data-hover-host]:has(:focus-visible)) .item,
  :global(:hover) > .fan > .item,
  :global(:has(:focus-visible)) > .fan > .item,
  .fan:has(:global([aria-expanded='true'])) .item {
    opacity: 1;
    pointer-events: auto;
    transform: translate(var(--place));
    transition:
      transform var(--spring-pop-duration) var(--spring-pop) calc(var(--k) * var(--fade-in) / 3),
      opacity var(--fade-in) var(--curve-out) calc(var(--k) * var(--fade-in) / 3);
  }
  .fan--corner .item :global(.button.button--ghost) {
    background: color-mix(in oklab, var(--neutral-10) 5%, var(--bg-raised));
    box-shadow: var(--shadow-raised);
  }
  .fan--corner .item :global(.button.button--ghost:hover:not(:disabled)),
  .fan--corner .item--open :global(.button.button--ghost) {
    background: color-mix(in oklab, var(--neutral-10) 11%, var(--bg-raised));
    color: var(--text-default);
  }
  .fan--inline .item :global(.button.button--ghost) {
    background: var(--hover-action-bg, transparent);
    color: var(--hover-action-fg, var(--text-muted));
  }
  .fan--inline .item :global(.button.button--ghost:hover:not(:disabled)),
  .fan--inline .item--open :global(.button.button--ghost) {
    background: var(
      --hover-action-bg-hover,
      color-mix(in oklab, var(--neutral-10) 9%, transparent)
    );
    color: var(--hover-action-fg, var(--text-default));
  }
  :global(html.motion-reduce) .fan > .item {
    transform: translate(var(--place));
    transition: opacity var(--fade-in) ease;
  }
  @media (prefers-reduced-motion: reduce) {
    :global(html:not(.motion-full)) .fan > .item {
      transform: translate(var(--place));
      transition: opacity var(--fade-in) ease;
    }
  }
  @media (hover: none) {
    .fan > .item {
      opacity: 1;
      pointer-events: auto;
      transform: translate(var(--place));
    }
    .fan--menu > .item--quick {
      display: none;
    }
    .item :global(.button::after) {
      content: '';
      position: absolute;
      inset: -0.5rem -0.125rem;
    }
    .fan--menu .item :global(.button::after) {
      inset: -0.5rem;
    }
  }
</style>
