<script lang="ts">
  import SettingsRail from './SettingsRail.svelte';
  import { swap } from './motion.svelte';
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
  <div class="frame">
    <div class="grid">
      <div class="aside" {@attach scrollFade()}>
        <SettingsRail {groups} {activeId} {label} {onselect} />
      </div>
      <div class="stack" {@attach scrollFade()}>
        <div class="sections" {@attach swap(() => activeId)}>
          {@render children()}
        </div>
        {#if footer}<div class="foot">{@render footer()}</div>{/if}
      </div>
    </div>
  </div>
</div>

<style>
  .shell {
    --section-r: var(--radius-card);
    display: flex;
    flex-direction: column;
    gap: var(--gap-page-title);
    max-width: 100rem;
    margin: 0 auto;
    padding: var(--page-gutter);
  }
  .frame {
    container: settings / inline-size;
    min-width: 0;
  }
  .grid {
    display: grid;
    grid-template-columns: 13rem minmax(0, 1fr);
    gap: var(--gap-group);
    align-items: start;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
    min-width: 0;
  }
  .sections {
    display: flex;
    flex-direction: column;
    gap: var(--gap-group);
    min-width: 0;
  }
  .foot {
    display: flex;
    justify-content: center;
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
    color: var(--text-muted);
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
    .frame {
      flex: 1 1 auto;
      min-height: 0;
    }
    .grid {
      height: 100%;
      align-items: stretch;
    }
    .aside,
    .stack {
      --fade-top: 0;
      --fade-bottom: 0;
      --fade-size: 3.5rem;
      min-height: 0;
      overflow-y: auto;
      overscroll-behavior-y: contain;
      mask-image: linear-gradient(
        to bottom,
        rgb(0 0 0 / calc(1 - var(--fade-top))) 0,
        rgb(0 0 0) calc(var(--fade-size) * var(--fade-top)),
        rgb(0 0 0) calc(100% - var(--fade-size) * var(--fade-bottom)),
        rgb(0 0 0 / calc(1 - var(--fade-bottom))) 100%
      );
    }
    .aside :global(nav) {
      position: relative;
      top: 0;
    }
    .aside,
    .stack {
      margin: calc(var(--space-2) * -1);
      padding: var(--space-2);
    }
    .stack > *,
    .sections > :global(*) {
      flex-shrink: 0;
    }
  }
  @media (max-width: 64rem) {
    .shell {
      gap: var(--gap-group);
    }
  }
  @container settings (width < 44rem) {
    .grid {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--gap-field);
    }
  }
</style>
