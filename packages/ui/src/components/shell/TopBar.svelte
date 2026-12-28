<script lang="ts">
  import { PanelLeft, Search } from 'lucide-svelte';
  import { group } from '../../motion/index';
  import { hint, isTruncated } from '../navigation/hint';
  import { initial } from '../navigation/initial';
  import RemoteImg from './RemoteImg.svelte';
  import type { TopBarProps } from './types';

  let {
    org,
    scrolled = false,
    onMenu,
    onSearch = undefined,
    children = undefined,
    actions = undefined
  }: TopBarProps = $props();
</script>

<header
  class="topbar"
  class:topbar--raised={scrolled}
  data-material="chrome"
  data-material-edge="bottom"
  {@attach group('plate', { rows: '.topbar-btn' })}
>
  <button
    type="button"
    class="topbar-btn topbar-menu"
    aria-label="Open navigation"
    onclick={onMenu}
  >
    <PanelLeft size={16} strokeWidth={1.75} aria-hidden="true" />
  </button>
  <div class="topbar-place">
    {#if children}
      {@render children()}
    {:else}
      <span class="topbar-org-avatar" aria-hidden="true">
        {#if org.avatar}<RemoteImg src={org.avatar} />{:else}{initial(org.name)}{/if}
      </span>
      <span
        class="topbar-org-name"
        data-allow-clip
        {@attach hint((el) => (isTruncated(el) ? org.name : null), 'bottom')}>{org.name}</span
      >
    {/if}
  </div>
  {#if actions}<div class="topbar-actions">{@render actions()}</div>{/if}
  {#if onSearch}
    <button type="button" class="topbar-btn" aria-label="Search" onclick={onSearch}>
      <Search size={16} strokeWidth={1.75} aria-hidden="true" />
    </button>
  {/if}
</header>

<style>
  .topbar {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-control);
    box-sizing: border-box;
    height: var(--bar-height);
    padding: 0 var(--space-2);
    border: 0;
  }
  .topbar::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    height: 1px;
    background: var(--material-border);
    opacity: 0;
    transition: opacity var(--fade-in) var(--curve-out);
    pointer-events: none;
  }
  .topbar--raised::after {
    opacity: 1;
  }
  .topbar-btn {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--control-md);
    height: var(--control-md);
    padding: 0;
    border: none;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: none;
    color: var(--material-text-muted);
    cursor: pointer;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .topbar-menu {
    display: var(--bar-menu, inline-flex);
  }
  .topbar-btn:hover {
    color: var(--material-text);
  }
  .topbar-btn:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .topbar-btn::before {
      content: '';
      position: absolute;
      inset: -0.375rem;
    }
    .topbar-btn:active {
      background: var(--float-press);
    }
  }
  .topbar-place {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--gap-label);
    min-width: 0;
    padding-inline: var(--space-1);
  }
  .topbar-actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-control);
  }
  .topbar-org-avatar {
    display: grid;
    flex-shrink: 0;
    place-items: center;
    width: 1.25rem;
    height: 1.25rem;
    overflow: hidden;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--fill-medium);
    color: var(--material-text-muted);
    font-size: var(--text-micro);
    font-weight: var(--weight-semibold);
    line-height: 1;
  }
  .topbar-org-avatar :global(img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .topbar-org-name {
    min-width: 0;
    overflow: hidden;
    color: var(--material-text);
    font-size: var(--text-headline);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-headline);
    line-height: var(--lh-headline);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
