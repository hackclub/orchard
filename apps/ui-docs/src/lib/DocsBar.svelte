<script lang="ts">
  import { onMount } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { page } from '$app/state';
  import { Breadcrumbs, Button, IconButton } from '@orchardlabs/ui';
  import { Menu, Moon, Search as SearchIcon, Sun } from 'lucide-svelte';
  import AccentPicker from './AccentPicker.svelte';
  import MotionPicker from './MotionPicker.svelte';
  import { trailOf } from './nav';
  import { capsOf } from './shortcut';
  import { theme } from './theme.svelte';

  let {
    sheet,
    navOpen,
    onnav,
    onsearch
  }: { sheet: boolean; navOpen: boolean; onnav: () => void; onsearch: () => void } = $props();

  const compact = new MediaQuery('width < 48rem');
  let keys = $state('⌘K');

  const path = $derived(page.url.pathname);
  const trail = $derived(trailOf(path));
  const crumbs = $derived(compact.current ? trail.slice(-1) : trail);

  onMount(() => {
    keys = capsOf('mod+k');
  });
</script>

<div class="soften" aria-hidden="true"></div>
<header class="touch-hit" data-material="chrome" data-material-edge="bottom">
  <span class="menu" class:menu--always={sheet} data-nav-trigger>
    <IconButton icon={Menu} label="Open navigation" aria-expanded={navOpen} onclick={onnav} />
  </span>
  <div class="place">
    {#key path}<div class="crumbs"><Breadcrumbs {crumbs} /></div>{/key}
  </div>
  <div class="tools">
    <span class="system">{compact.current ? 'System' : 'Following system'}</span>
    {#if compact.current}
      <IconButton icon={SearchIcon} label="Search components" onclick={onsearch} />
    {:else}
      <span class="search">
        <Button
          icon={SearchIcon}
          shortcut={keys}
          aria-label="Search components"
          style="width: 100%"
          onclick={onsearch}>Search</Button
        >
      </span>
    {/if}
    <MotionPicker compact={compact.current} />
    <IconButton
      icon={theme.dark ? Sun : Moon}
      label={theme.dark ? 'Switch to light theme' : 'Switch to dark theme'}
      data-testid="scheme-toggle"
      onclick={() => theme.toggleScheme()}
    />
    <span class="accent"><AccentPicker /></span>
  </div>
</header>

<style>
  .soften {
    position: sticky;
    top: 0;
    z-index: var(--z-nav);
    height: 0;
    pointer-events: none;
  }
  .soften::before {
    position: absolute;
    inset: 0 0 auto;
    height: calc(var(--bar-height) * 2);
    backdrop-filter: var(--material-thin-filter);
    clip-path: inset(0 0 var(--bar-height));
    content: '';
  }
  header {
    position: sticky;
    top: 0;
    z-index: var(--z-nav);
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--bar-height);
    padding-inline: var(--page-gutter);
  }
  .menu {
    display: flex;
    margin-left: calc(var(--space-2) * -1);
  }
  .place {
    flex: 1;
    min-width: 0;
  }
  .crumbs {
    transition: opacity var(--fade-in) var(--curve-out);
  }
  @starting-style {
    .crumbs {
      opacity: 0;
    }
  }
  .tools {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-2);
    margin-right: calc(var(--space-2) * -1);
  }
  .system {
    display: none;
    color: var(--material-text-muted);
    font-size: var(--text-callout);
    white-space: nowrap;
  }
  :global(html[data-motion-system]) .system {
    display: inline;
  }
  .search {
    width: 13rem;
  }
  .search :global(.label) {
    flex: 1;
    color: var(--material-text-muted);
    font-weight: var(--weight-regular);
    text-align: left;
  }
  .accent {
    display: none;
  }
  @media (width < 48rem) {
    .search {
      display: none;
    }
  }
  @media (width >= 48rem) {
    .accent {
      display: contents;
    }
  }
  @media (width >= 64rem) {
    .menu:not(.menu--always) {
      display: none;
    }
  }
  @media (width >= 80rem) {
    .menu {
      display: none;
    }
  }
  @media (pointer: coarse) {
    .tools {
      gap: var(--space-3);
    }
  }
</style>
