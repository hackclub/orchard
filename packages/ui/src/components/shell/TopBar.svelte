<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { PanelLeft, Search } from '@lucide/svelte';
  import { hint, isTruncated } from '../navigation/hint';
  import { initial } from '../navigation/initial';
  import RemoteImg from './RemoteImg.svelte';
  import type { TopBarProps } from './types';

  let {
    org,
    scrolled = false,
    attached = false,
    onMenu,
    onSearch = undefined,
    children = undefined,
    actions = undefined
  }: TopBarProps = $props();

  let missing = $state<string | null>();
</script>

<header
  class="topbar"
  class:topbar--raised={scrolled}
  class:topbar--attached={attached}
  data-material={scrolled ? 'chrome' : undefined}
>
  <button
    type="button"
    class="topbar-btn topbar-menu"
    aria-label="Open navigation"
    onclick={onMenu}
  >
    <Icon icon={PanelLeft} size={19} />
  </button>
  {#if children}
    <div class="topbar-place">{@render children()}</div>
  {:else}
    <span class="topbar-title" aria-hidden={!scrolled}>
      <span class="topbar-org-avatar" data-tile>
        {#if org.avatar && org.avatar !== missing}<RemoteImg
            src={org.avatar}
            onerror={() => (missing = org.avatar)}
          />{:else}{initial(org.name)}{/if}
      </span>
      <span
        class="topbar-org-name"
        data-allow-clip
        {@attach hint((el) => (scrolled && isTruncated(el) ? org.name : null), 'bottom')}
        >{org.name}</span
      >
    </span>
  {/if}
  {#if actions}<div class="topbar-actions">{@render actions()}</div>{/if}
  {#if onSearch}
    <button type="button" class="topbar-btn" aria-label="Search" onclick={onSearch}>
      <Icon icon={Search} size={19} />
    </button>
  {/if}
</header>

<style>
  .topbar {
    --topbar-touch: calc(var(--space-10) + var(--space-1));
    --topbar-safe: 0px;
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--space-1);
    box-sizing: border-box;
    height: calc(var(--topbar-h, var(--topbar-touch)) + var(--topbar-safe));
    padding: var(--topbar-safe) var(--space-1) 0;
    border: 0;
    border-radius: 0;
    transition:
      background-color var(--fade-in) var(--curve-out),
      box-shadow var(--fade-in) var(--curve-out);
  }
  @media (prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active) {
    .topbar {
      transition: box-shadow var(--fade-in) var(--curve-out);
    }
  }
  :global(html.reduce-transparency) .topbar,
  :global(html.contrast-high) .topbar {
    transition: box-shadow var(--fade-in) var(--curve-out);
  }
  .topbar--attached {
    --topbar-safe: env(safe-area-inset-top, 0px);
  }
  .topbar--raised {
    box-shadow: 0 var(--hairline) 0 var(--rule);
  }
  .topbar-btn {
    display: inline-flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--topbar-touch);
    height: var(--topbar-touch);
    padding: 0;
    border: none;
    border-radius: var(--radius-pill);
    background: none;
    color: var(--accent);
    cursor: pointer;
    transition: background-color var(--fade-color) var(--curve-out);
  }
  .topbar-menu {
    display: var(--bar-menu, inline-flex);
  }
  .topbar-btn:active {
    background-color: var(--fill-medium);
  }
  .topbar-btn:focus-visible {
    background-color: var(--fill-soft);
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .topbar-title {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    min-width: 0;
    opacity: 0;
    transform: translate3d(0, calc(var(--space-2) - var(--space-1) / 2), 0);
    transition:
      opacity var(--fade-out) var(--curve-in),
      transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .topbar--raised .topbar-title {
    opacity: 1;
    transform: translate3d(0, 0, 0);
    transition:
      opacity var(--fade-in) var(--curve-out),
      transform calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .topbar-place {
    display: flex;
    flex: 1;
    align-items: center;
    min-width: 0;
    padding-left: var(--space-2);
    container-type: inline-size;
  }
  .topbar-actions {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    gap: var(--gap-control);
  }
  @media not ((hover: hover) and (pointer: fine)) {
    .topbar-actions {
      gap: var(--gap-touch);
      margin-right: calc(var(--gap-touch) - var(--gap-control));
    }
  }
  .topbar-org-avatar {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: var(--tile-sm);
    height: var(--tile-sm);
    overflow: hidden;
    border-radius: var(--radius-tile-sm);
    corner-shape: var(--corner-capsule);
    background: var(--fill-medium);
    color: var(--material-text-muted, var(--text-muted));
    font-size: var(--text-micro);
    font-weight: var(--weight-semibold);
    line-height: var(--lh-micro);
  }
  .topbar-org-avatar :global(img) {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .topbar-org-name {
    min-width: 0;
    overflow: hidden;
    color: var(--material-text, var(--text-default));
    font-size: var(--text-headline);
    font-weight: var(--weight-semibold);
    letter-spacing: var(--track-headline);
    line-height: var(--lh-headline);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
