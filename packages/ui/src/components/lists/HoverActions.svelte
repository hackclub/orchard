<script lang="ts">
  import { Ellipsis } from '@lucide/svelte';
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
    size = 'sm',
    pinned = false,
    class: className = ''
  }: HoverActionsProps = $props();

  const LEAVE_GRACE = 280;

  const touch = new MediaQuery('not ((hover: hover) and (pointer: fine))', false);
  const parts = $derived(splitActions(actions, menu, touch.current));
  const inMenu = $derived(touch.current ? actions : parts.folded);
  let open = $state(false);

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
    class="fan fan--{layout} fan--{size} {className}"
    class:fan--menu={parts.hasMenu}
    class:fan--pinned={pinned}
    role="group"
    aria-label={label}
    data-hover-actions
    {@attach closeOnLeave}
  >
    {#each parts.shown as action (action.label)}
      <span class="item item--quick">
        <IconButton
          {size}
          icon={action.icon}
          label={action.label}
          href={action.href}
          disabled={action.disabled}
          onclick={action.onclick}
        />
      </span>
    {/each}
    {#if parts.hasMenu}
      <span class="item" class:item--open={open}>
        <Menu {label} bind:open>
          {#snippet trigger(props)}
            <IconButton {size} {...props} icon={Ellipsis} label={menuLabel} />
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
    --size: var(--control-sm);
    z-index: 1;
    display: flex;
    gap: var(--gap-hint);
    pointer-events: none;
  }
  .fan--md {
    --size: var(--control-md);
    gap: var(--gap-related);
  }
  .fan--corner {
    position: absolute;
    top: var(--hover-actions-top, 0.75rem);
    right: var(--hover-actions-right, 0.75rem);
  }
  .fan--inline {
    position: relative;
    flex-shrink: 0;
  }
  .item {
    display: grid;
    place-items: center;
    width: var(--size);
    height: var(--size);
    opacity: 0;
    transform: translate(calc(0.25rem * var(--motion-move)), calc(-0.25rem * var(--motion-move)))
      scale(calc(1 - 0.04 * var(--motion-move)));
    transition:
      transform calc(var(--hover-out) * var(--motion-move)) var(--curve-out),
      opacity var(--fade-out) var(--curve-in);
  }
  .fan--inline .item {
    transform: translateX(calc(0.25rem * var(--motion-move)))
      scale(calc(1 - 0.04 * var(--motion-move)));
  }
  .fan--pinned .item,
  :global([data-hover-host='pinned']) .item,
  :global([data-hover-host]:has(:focus-visible)) .item,
  :global(:has(:focus-visible)) > .fan > .item,
  .fan:has(:global([aria-expanded='true'])) .item {
    opacity: 1;
    pointer-events: auto;
    transform: none;
    transition:
      transform calc(var(--spring-pop-duration) * var(--motion-move)) var(--spring-pop),
      opacity var(--fade-in) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    :global([data-hover-host]:hover) .item,
    :global(:hover) > .fan > .item {
      opacity: 1;
      pointer-events: auto;
      transform: none;
      transition:
        transform calc(var(--hover-in) * var(--motion-move)) var(--curve-out),
        opacity var(--fade-in) var(--curve-out);
    }
  }
  .fan--corner .item :global(.button.button--ghost) {
    background: color-mix(in oklab, var(--neutral-10) 5%, var(--bg-raised));
    box-shadow: var(--shadow-raised);
  }
  .fan--corner .item--open :global(.button.button--ghost) {
    background: color-mix(in oklab, var(--neutral-10) 11%, var(--bg-raised));
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .fan--corner .item :global(.button.button--ghost:hover:not(:disabled)) {
      background: color-mix(in oklab, var(--neutral-10) 11%, var(--bg-raised));
      color: var(--text-default);
    }
  }
  .fan--inline .item :global(.button.button--ghost) {
    background: var(--hover-action-bg, transparent);
    color: var(--hover-action-fg, var(--text-muted));
  }
  .fan--inline .item--open :global(.button.button--ghost) {
    background: var(
      --hover-action-bg-hover,
      color-mix(in oklab, var(--neutral-10) 9%, transparent)
    );
    color: var(--hover-action-fg, var(--text-default));
  }
  @media (hover: hover) and (pointer: fine) {
    .fan--inline .item :global(.button.button--ghost:hover:not(:disabled)) {
      background: var(
        --hover-action-bg-hover,
        color-mix(in oklab, var(--neutral-10) 9%, transparent)
      );
      color: var(--hover-action-fg, var(--text-default));
    }
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .fan > .item {
      opacity: 1;
      pointer-events: auto;
      transform: none;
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
    .fan--md .item :global(.button::after) {
      inset: -0.375rem -0.25rem;
    }
    .fan--md.fan--menu .item :global(.button::after) {
      inset: -0.375rem;
    }
  }
</style>
