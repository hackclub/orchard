<script lang="ts">
  import { TILE, tileSize } from '../../tokens/corner';
  import { holdIcons } from '../icons/icon';
  import type { ToneTileProps } from './types';

  let {
    tone = 'neutral',
    size = 36,
    solid = false,
    class: klass = '',
    label = undefined,
    children
  }: ToneTileProps = $props();

  const box = $derived(tileSize(size));

  holdIcons(() => TILE[box]);
</script>

<span
  class="ui-tone-tile ui-tone-tile--{tone} ui-tone-tile--{box} {klass}"
  class:ui-tone-tile--solid={solid}
  data-tile
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  {@render children()}
</span>

<style>
  .ui-tone-tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--_size);
    height: var(--_size);
    border-radius: calc(var(--tile-r, var(--_r)) * var(--corner-scale));
    mask: var(--squircle);
    corner-shape: var(--corner);
    background: var(--fill-quiet);
    color: var(--text-muted);
    flex-shrink: 0;
    overflow: hidden;
    transition:
      background-color var(--fade-color) var(--curve-out),
      color var(--fade-color) var(--curve-out);
  }
  .ui-tone-tile--sm {
    --_size: var(--tile-sm);
    --_r: var(--radius-tile-sm);
  }
  .ui-tone-tile--md {
    --_size: var(--tile-md);
    --_r: var(--radius-tile-md);
  }
  .ui-tone-tile--lg {
    --_size: var(--tile-lg);
    --_r: var(--radius-tile-lg);
  }
  .ui-tone-tile--success {
    background: var(--status-success-bg);
    color: var(--status-success);
  }
  .ui-tone-tile--error {
    background: var(--status-error-bg);
    color: var(--status-error);
  }
  .ui-tone-tile--warning {
    background: var(--status-warning-bg);
    color: var(--status-warning);
  }
  .ui-tone-tile--info {
    background: var(--status-info-bg);
    color: var(--status-info);
  }
  .ui-tone-tile--progress {
    background: var(--status-progress-bg);
    color: var(--status-progress);
  }
  .ui-tone-tile--accent {
    background: color-mix(in oklab, var(--accent-solid) 12%, transparent);
    color: var(--tinted-text);
  }
  .ui-tone-tile--solid.ui-tone-tile--accent {
    background: var(--accent-solid);
  }
  .ui-tone-tile--solid {
    color: var(--on-solid);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12);
  }
  .ui-tone-tile--solid.ui-tone-tile--neutral {
    background: var(--status-neutral-solid);
    color: var(--on-solid);
  }
  .ui-tone-tile--solid.ui-tone-tile--success {
    background: var(--status-success-solid);
    color: var(--on-solid);
  }
  .ui-tone-tile--solid.ui-tone-tile--error {
    background: var(--status-error-solid);
    color: var(--on-solid);
  }
  .ui-tone-tile--solid.ui-tone-tile--warning {
    background: var(--amber-solid);
    color: var(--on-solid);
  }
  .ui-tone-tile--solid.ui-tone-tile--info {
    background: var(--status-info-solid);
    color: var(--on-solid);
  }
  .ui-tone-tile--solid.ui-tone-tile--progress {
    background: var(--status-progress-solid);
    color: var(--on-solid);
  }
</style>
