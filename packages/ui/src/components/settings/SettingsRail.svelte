<script lang="ts">
  import { group as grouped, indicator } from '../../motion/index';
  import { Edges } from '../data/edges.svelte';
  import type { SettingsRailProps } from './types';

  let {
    groups,
    activeId,
    label = 'Settings sections',
    onselect = undefined
  }: SettingsRailProps = $props();

  let railEl = $state<HTMLElement | undefined>(undefined);
  const PEEK = 32;
  const edges = new Edges();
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
    const [start, end] = [link.left - rail.left - PEEK, link.right - rail.right + PEEK];
    if (start < 0) el.scrollLeft += start;
    else if (end > 0) el.scrollLeft += Math.min(end, start);
  });
</script>

<nav
  class="rail"
  class:rail--before={edges.left}
  class:rail--after={edges.right}
  aria-label={label}
  bind:this={railEl}
  {@attach edges.watch}
  {@attach grouped('plate', { rows: '[data-rail-id]' })}
>
  <span
    class="here"
    data-rail-here
    aria-hidden="true"
    {@attach indicator(current, { stretch: 0, exact: true })}
  ></span>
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
          <span class="ui-held" data-label={item.label}><span>{item.label}</span></span>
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
  .here {
    position: absolute;
    top: 0;
    left: 0;
    z-index: -1;
    border-radius: var(--radius-row);
    corner-shape: var(--corner-capsule);
    background: var(--fill-medium);
    pointer-events: none;
  }
  .rail > :global([data-group-plate]) {
    background: var(--fill-soft);
  }
  .rail > :global([data-group-plate][data-on]) {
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
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    letter-spacing: var(--track-body);
    color: var(--text-faint);
  }
  .link {
    display: flex;
    align-items: center;
    min-height: var(--control-md);
    padding: 0 var(--space-2);
    border-radius: var(--radius-row);
    corner-shape: var(--corner-capsule);
    font-size: var(--text-callout);
    line-height: var(--lh-callout);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    letter-spacing: var(--track-body);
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
  @container settings (width < 44rem) {
    .rail {
      position: relative;
      top: 0;
      flex-direction: row;
      gap: var(--space-1);
      margin: calc(var(--space-1) * -1);
      padding: var(--space-1);
      overflow-x: auto;
      scroll-padding-inline: var(--space-8);
      scrollbar-width: none;
      mask-image: linear-gradient(
        90deg,
        transparent,
        black var(--rail-before, 0px) calc(100% - var(--rail-after, 0px)),
        transparent
      );
    }
    .rail--before {
      --rail-before: var(--space-8);
    }
    .rail--after {
      --rail-after: var(--space-8);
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
      min-height: var(--row-menu);
      padding: var(--space-1) var(--control-pad);
      border-radius: var(--radius-pill);
      white-space: nowrap;
    }
    .here {
      border-radius: var(--radius-pill);
    }
  }
</style>
