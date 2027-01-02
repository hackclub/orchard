<script lang="ts">
  import { group } from '../../motion/index';
  import { flow } from '../content/flow';
  import { keepFocus } from './focus';
  import { marker } from './motion.svelte';
  import type { ListProps } from './types';

  let { inset = true, label = undefined, class: className = '', children }: ListProps = $props();
</script>

<div
  class="list {className}"
  class:list--inset={inset}
  data-surface={inset ? 'card' : undefined}
  role="list"
  aria-label={label}
  data-flow
  {@attach group('plate', { rows: '[data-row-face="target"]' })}
  {@attach marker()}
  {@attach flow()}
  {@attach keepFocus()}
>
  {@render children()}
</div>

<style>
  .list {
    --list-r: var(--section-r, var(--radius-card));
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .list--inset {
    border-radius: calc(var(--list-r) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
    overflow: clip;
  }
  .list--inset > :global(:nth-child(1 of [role='listitem'])) {
    --row-top: calc(var(--list-r) * var(--corner-scale));
  }
  .list--inset > :global(:nth-last-child(1 of [role='listitem'])) {
    --row-bottom: calc(var(--list-r) * var(--corner-scale));
  }
  .list > :global([data-group-plate]) {
    background: var(--bg-hover);
  }
  .list > :global([data-group-plate][data-on]) {
    opacity: 1;
  }
  .list:not(:has(> :global([role='listitem'] ~ [role='listitem']))) {
    --list-r: var(--section-r, var(--radius-strip));
  }
  .list > :global([data-selection]) {
    position: absolute;
    top: 0;
    left: 0;
    z-index: -1;
    corner-shape: var(--corner);
    background: var(--bg-active);
    box-shadow: var(--mark-edge);
    opacity: 0;
    pointer-events: none;
    transition:
      transform calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      width calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      height calc(var(--spring-glide-duration) * var(--motion-move)) var(--spring-glide),
      opacity var(--fade-out) var(--curve-in);
  }
  .list > :global([data-selection][data-on]) {
    opacity: 1;
  }
  .list > :global([data-selection][data-still]) {
    transition: none;
  }
</style>
