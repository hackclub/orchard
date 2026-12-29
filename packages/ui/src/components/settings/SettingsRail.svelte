<script lang="ts">
  import { group as grouped } from '../../motion/index';
  import { follow } from './motion.svelte';
  import type { SettingsRailProps } from './types';

  let {
    groups,
    activeId,
    label = 'Settings sections',
    onselect = undefined
  }: SettingsRailProps = $props();

  let railEl = $state<HTMLElement | undefined>(undefined);
  let lastScrolled: string | null = null;

  const current = () => {
    void groups;
    return railEl?.querySelector<HTMLElement>(`[data-rail-id="${CSS.escape(activeId)}"]`);
  };

  function pick(event: MouseEvent, id: string) {
    if (!onselect || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (onselect(id) !== false) event.preventDefault();
  }

  $effect(() => {
    const id = activeId;
    const el = railEl;
    if (!el || lastScrolled === id) return;
    lastScrolled = id;
    if (getComputedStyle(el).flexDirection !== 'row') return;
    const rail = el.getBoundingClientRect();
    const link = el.querySelector(`[data-rail-id="${id}"]`)?.getBoundingClientRect();
    if (!link) return;
    if (link.left < rail.left) el.scrollLeft += link.left - rail.left;
    else if (link.right > rail.right)
      el.scrollLeft += Math.min(link.right - rail.right, link.left - rail.left);
  });
</script>

<nav
  class="rail"
  aria-label={label}
  bind:this={railEl}
  {@attach grouped('plate', { rows: '[data-rail-id]' })}
>
  <span class="here" data-rail-here aria-hidden="true" {@attach follow(current)}></span>
  {#each groups as group (group.label)}
    <div class="group">
      <p class="title">{group.label}</p>
      {#each group.items as item (item.id)}
        <a
          href={item.href}
          data-rail-id={item.id}
          class="link"
          class:link--active={activeId === item.id}
          aria-current={activeId === item.id ? 'page' : undefined}
          onclick={(event) => pick(event, item.id)}
        >
          {item.label}
        </a>
      {/each}
    </div>
  {/each}
</nav>

<style>
  .rail {
    position: sticky;
    top: var(--space-2);
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
  }
  .here {
    position: absolute;
    top: 0;
    left: 0;
    z-index: -1;
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--nav-active-bg);
    box-shadow: var(--nav-active-shadow);
    opacity: 0;
    transform-origin: 0 0;
    pointer-events: none;
  }
  .here:global([data-on]) {
    opacity: 1;
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .title {
    margin: 0 0 var(--space-1);
    padding-left: var(--space-2);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
  }
  .link {
    display: flex;
    align-items: center;
    min-height: var(--row-menu);
    padding: var(--space-1) var(--space-2);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
    font-size: var(--text-body);
    line-height: var(--lh-body);
    font-weight: var(--weight-medium);
    color: var(--text-muted);
    text-decoration: none;
    transition: color var(--fade-color) var(--curve-out);
  }
  .link--active {
    color: var(--text-default);
  }
  @media (hover: hover) and (pointer: fine) {
    .link:hover {
      color: var(--text-default);
    }
  }
  .link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  @media (pointer: coarse) {
    .link {
      min-height: 2.75rem;
    }
  }
  @media (max-width: 900px) {
    .rail {
      position: relative;
      top: 0;
      flex-direction: row;
      gap: var(--space-1);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .rail::-webkit-scrollbar {
      display: none;
    }
    .group {
      flex-direction: row;
      align-items: center;
      flex-shrink: 0;
    }
    .title {
      display: none;
    }
    .link {
      padding: var(--space-1) var(--space-3);
      white-space: nowrap;
    }
  }
</style>
