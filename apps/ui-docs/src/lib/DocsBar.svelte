<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { Breadcrumbs, Button, IconButton } from '@orchardlabs/ui';
  import { Menu, Moon, Ruler, Search as SearchIcon, Sun } from 'lucide-svelte';
  import AccentPicker from './AccentPicker.svelte';
  import MotionPicker from './MotionPicker.svelte';
  import { trailOf } from './nav';
  import { capsOf } from './shortcut';
  import { theme } from './theme.svelte';

  let {
    sheet,
    navOpen,
    measuring = $bindable(false),
    onnav,
    onsearch
  }: {
    sheet: boolean;
    navOpen: boolean;
    measuring?: boolean;
    onnav: () => void;
    onsearch: () => void;
  } = $props();

  let keys = $state('');
  let ruler = $state('');

  const path = $derived(page.url.pathname);
  const trail = $derived(trailOf(path));

  onMount(() => {
    keys = capsOf('mod+k');
    ruler = capsOf('alt+shift+g');
  });
</script>

<header class="touch-hit" data-material="chrome">
  <span class="menu" class:menu--always={sheet} data-nav-trigger>
    <IconButton icon={Menu} label="Open navigation" aria-expanded={navOpen} onclick={onnav} />
  </span>
  <div class="place">
    {#key path}<div class="crumbs"><Breadcrumbs crumbs={trail} /></div>{/key}
  </div>
  <div class="tools">
    <span class="search-icon">
      <IconButton icon={SearchIcon} label="Search components" onclick={onsearch} />
    </span>
    <span class="search" class:search--ready={keys}>
      <Button
        icon={SearchIcon}
        shortcut={keys || '⌘K'}
        aria-label="Search components"
        style="width: 100%"
        onclick={onsearch}>Search</Button
      >
    </span>
    <span class="ruler">
      <IconButton
        icon={Ruler}
        label="Show alignment"
        tooltip="Show alignment {ruler}"
        aria-pressed={measuring}
        onclick={() => (measuring = !measuring)}
      />
    </span>
    <MotionPicker />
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
    border: 0;
    border-radius: 0 0 calc(var(--radius-panel) * var(--corner-scale))
      calc(var(--radius-panel) * var(--corner-scale));
    corner-shape: var(--corner);
    box-shadow: var(--shadow-raised);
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
  .search {
    width: 13rem;
  }
  .search :global(.label) {
    flex: 1;
    color: var(--material-text-muted);
    font-weight: var(--weight-regular);
    text-align: left;
  }
  .ruler {
    display: contents;
  }
  .accent {
    display: none;
  }
  .search:not(.search--ready) :global(.kbds) {
    visibility: hidden;
  }
  .search-icon {
    display: none;
  }
  @media (width < 48rem) {
    .search {
      display: none;
    }
    .search-icon {
      display: contents;
    }
    .crumbs :global(.item:not(.item--last)),
    .crumbs :global(.sep) {
      display: none;
    }
    .crumbs :global(.item--last) {
      margin-left: calc(var(--space-1) * -1);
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
