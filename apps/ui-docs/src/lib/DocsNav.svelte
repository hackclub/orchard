<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { press, Sidebar } from '@orchardlabs/ui';
  import { navGroups } from './nav';

  let { touch = false, tools }: { touch?: boolean; tools?: Snippet } = $props();

  const path = $derived(page.url.pathname);
  const sections = $derived(
    navGroups.map((group) => ({
      label: group.title,
      items: group.items.map((item) => ({
        label: item.title,
        href: item.href,
        active: item.href === path
      }))
    }))
  );

  const reveal = (el: HTMLElement) => {
    const frame = requestAnimationFrame(() => {
      const link = el.querySelector<HTMLElement>('[aria-current=page]');
      const list = link?.closest<HTMLElement>('.list');
      if (!link || !list) return;
      const top = link.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (top > list.clientHeight - 64) list.scrollTop += top - list.clientHeight / 2;
    });
    return () => cancelAnimationFrame(frame);
  };
</script>

<div class="docs-nav" class:touch {@attach reveal}>
  <a href="/" class="home" aria-label="Orchard Design System home" {@attach press('tint')}></a>
  <Sidebar
    label="Documentation"
    org={{ name: 'Orchard UI', avatar: '/favicon.svg' }}
    variant="drawer"
    liquid
    {sections}
  />
  {#if tools}<div class="tools touch-hit">{@render tools()}</div>{/if}
</div>

<style>
  .docs-nav {
    --sidebar-w: 100%;
    --sidebar-line: 1;
    --sidebar-top: var(--space-1);
    --nav-row-h: var(--row-menu);
    position: relative;
    height: 100%;
    min-width: 0;
  }
  .docs-nav.touch {
    --nav-row-h: var(--row-list);
  }
  .docs-nav > :global(nav.bar) {
    gap: 0;
    padding: 0 var(--nav-pad);
    border-radius: 0;
    background: none;
    backdrop-filter: none;
    box-shadow: none;
    --material-text-muted: var(--material-chrome-text-muted);
  }
  .docs-nav > :global(nav > .top) {
    z-index: 1;
    pointer-events: none;
  }
  .docs-nav > :global(nav > .top .head) {
    gap: var(--space-2);
    padding: 0 var(--space-2);
  }
  .docs-nav > :global(nav > .top::before) {
    position: absolute;
    inset: 0;
    z-index: -1;
    content: '';
  }
  .docs-nav:has(> :global(nav > .list[data-more-start])) > :global(nav > .top::before) {
    background: var(--material-tint);
    backdrop-filter: var(--material-filter);
  }
  .docs-nav:not(.touch):has(> :global(nav > .list[data-more-start])) > :global(nav > .top::before) {
    background: color-mix(in srgb, var(--material-tint) 25%, var(--bg-surface));
  }
  .docs-nav > :global(nav > .top::after) {
    opacity: 1;
  }
  .docs-nav > :global(nav > .top .avatar) {
    width: 1.5rem;
    height: 1.5rem;
    background: none;
  }
  .docs-nav :global(.list .item) {
    padding-inline: var(--space-2);
  }
  .docs-nav :global(.list .item:not([aria-current])) {
    color: var(--text-muted);
  }
  @media (hover: hover) and (pointer: fine) {
    .docs-nav :global(.list .item:not([aria-current]):hover) {
      color: var(--material-text);
    }
  }
  .docs-nav :global(.list .heading) {
    height: auto;
    padding: calc(var(--gap-group) - var(--space-1)) var(--space-2) var(--space-1);
    color: var(--material-text);
    font-size: var(--text-callout);
  }
  .docs-nav :global(.list) {
    margin-top: calc(var(--bar-height) * -1);
    padding-top: var(--bar-height);
    padding-bottom: var(--space-8);
    scroll-padding-block: calc(var(--bar-height) + var(--space-2)) var(--space-8);
  }
  .home {
    position: absolute;
    top: var(--space-1);
    left: var(--nav-pad);
    z-index: 2;
    width: 9rem;
    height: calc(var(--bar-height) - var(--space-2));
    border-radius: var(--radius-control);
    corner-shape: var(--corner-capsule);
  }
  .home:focus-visible {
    outline-offset: -2px;
  }
  .tools {
    position: absolute;
    top: 0;
    right: var(--space-4);
    z-index: 2;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--bar-height);
  }
  .touch .tools {
    right: var(--space-4);
  }
</style>
