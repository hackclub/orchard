<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Sidebar } from '@orchardlabs/ui';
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
  <a href="/" class="home" aria-label="Orchard Design System home"></a>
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
    box-shadow: none;
  }
  .docs-nav > :global(nav > .top::after) {
    content: none;
  }
  .docs-nav > :global(nav > .top > .head) {
    position: relative;
    z-index: 1;
    pointer-events: none;
    gap: var(--space-2);
    height: var(--bar-height);
    padding: 0 var(--space-2);
  }
  .docs-nav > :global(nav > .top > .head::before) {
    position: absolute;
    inset: 0 calc(var(--nav-pad) * -1);
    z-index: -1;
    content: '';
  }
  .docs-nav:has(> :global(nav > .list[data-more-start])) > :global(nav > .top > .head::before) {
    background: var(--material-tint);
    backdrop-filter: var(--material-filter);
  }
  .docs-nav > :global(nav > .top > .head::after) {
    position: absolute;
    inset: auto calc(var(--nav-pad) * -1) 0;
    height: 1px;
    background: var(--material-border);
    content: '';
  }
  .docs-nav > :global(nav > .top > .head .avatar) {
    width: 1.5rem;
    height: 1.5rem;
    background: none;
  }
  .docs-nav :global(.list .item) {
    padding-inline: var(--space-2);
  }
  .docs-nav :global(.list .item:not([aria-current], :hover)) {
    color: var(--material-text-muted);
  }
  .docs-nav :global(.list .heading) {
    height: 3rem;
    padding: var(--gap-group) var(--space-2) var(--space-2);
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
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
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
</style>
