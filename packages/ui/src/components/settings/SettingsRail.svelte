<script lang="ts">
  import type { SettingsRailProps } from './types';

  let { groups, activeId, label = 'Settings sections' }: SettingsRailProps = $props();

  let railEl = $state<HTMLElement | undefined>(undefined);
  let lastScrolled: string | null = null;

  $effect(() => {
    const id = activeId;
    const el = railEl;
    if (!el || lastScrolled === id) return;
    lastScrolled = id;
    if (getComputedStyle(el).flexDirection !== 'row') return;
    el.querySelector(`[data-rail-id="${id}"]`)?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest'
    });
  });
</script>

<nav class="rail" aria-label={label} bind:this={railEl}>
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
    gap: var(--space-5);
  }
  .group {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .title {
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    font-weight: 600;
    letter-spacing: var(--track-body);
    color: var(--text-faint);
    margin: 0 0 0.25rem;
    padding-left: var(--space-2);
  }
  .link {
    display: flex;
    align-items: center;
    height: 2rem;
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: 600;
    letter-spacing: var(--track-body);
    color: var(--text-muted);
    text-decoration: none;
    border-radius: calc(var(--radius-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    padding: 0 var(--space-2);
    transition:
      color var(--dur-fast),
      background-color var(--dur-fast);
  }
  .link:hover {
    color: var(--text-default);
    background-color: var(--fill-soft);
  }
  .link:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(var(--focus-ring-width) * -1);
  }
  .link--active {
    color: var(--text-default);
    background-color: var(--fill-medium);
  }
  @media (max-width: 900px) {
    .rail {
      position: static;
      flex-direction: row;
      overflow-x: auto;
      gap: var(--space-4);
      padding-bottom: 0.25rem;
      scrollbar-width: none;
    }
    .rail::-webkit-scrollbar {
      display: none;
    }
    .group {
      flex-direction: row;
      align-items: center;
      gap: 0.25rem;
      flex-shrink: 0;
    }
    .title {
      display: none;
    }
    .link {
      white-space: nowrap;
    }
  }
</style>
