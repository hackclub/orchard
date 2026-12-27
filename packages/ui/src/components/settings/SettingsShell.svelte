<script lang="ts">
  import SettingsRail from './SettingsRail.svelte';
  import { scrollFade } from './scroll-fade';
  import type { SettingsShellProps } from './types';

  let {
    groups,
    activeId,
    label,
    onselect = undefined,
    trail = undefined,
    header,
    footer = undefined,
    children
  }: SettingsShellProps = $props();
</script>

<div class="shell">
  {@render trail?.()}
  {@render header()}
  <div class="grid">
    <div class="aside" {@attach scrollFade()}>
      <SettingsRail {groups} {activeId} {label} {onselect} />
    </div>
    <div class="stack" {@attach scrollFade()}>
      {@render children()}
      {#if footer}<div class="foot">{@render footer()}</div>{/if}
    </div>
  </div>
</div>

<style>
  .shell {
    --section-r: var(--radius-widget);
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    max-width: 100rem;
    margin: 0 auto;
    padding: 1.5rem;
  }
  .grid {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr);
    gap: var(--space-6);
    align-items: start;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
  }
  .foot {
    display: flex;
    justify-content: center;
    padding-top: var(--space-4);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    color: var(--text-faint);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
  }
  .aside {
    min-width: 0;
  }
  @media (min-width: 64.0625rem) and (min-height: 32rem) {
    .shell {
      height: 100%;
      min-height: 0;
    }
    .grid {
      flex: 1 1 auto;
      align-items: stretch;
      min-height: 0;
    }
    .aside,
    .stack {
      --fade-top: 0;
      --fade-bottom: 0;
      --fade-size: 3.5rem;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior-y: contain;
      scrollbar-width: thin;
      mask-image: linear-gradient(
        to bottom,
        rgb(0 0 0 / calc(1 - var(--fade-top))) 0,
        rgb(0 0 0) calc(var(--fade-size) * var(--fade-top)),
        rgb(0 0 0) calc(100% - var(--fade-size) * var(--fade-bottom)),
        rgb(0 0 0 / calc(1 - var(--fade-bottom))) 100%
      );
    }
    .aside :global(nav) {
      position: static;
    }
    .stack {
      margin: -0.5rem;
      padding: 0.5rem;
    }
    .stack > :global(*) {
      flex-shrink: 0;
    }
  }
  @media (max-width: 64rem) {
    .grid {
      grid-template-columns: 1fr;
      gap: var(--space-4);
    }
  }
</style>
