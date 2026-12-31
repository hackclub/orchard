<script lang="ts">
  import { LETTER_HUES, hueOf } from './hue';
  import { initial } from '../navigation/initial';
  import type { MonogramProps } from './types';

  let { name, size = 'md' }: MonogramProps = $props();

  const hue = $derived(hueOf(name, LETTER_HUES));
  const letter = $derived(initial(name));
</script>

<span
  class="mono mono--{size}"
  data-tile
  style:--tone-bg="var(--{hue}-3)"
  style:--tone-fg="var(--{hue}-9)">{letter}</span
>

<style>
  .mono {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: var(--tile-sm);
    height: var(--tile-sm);
    border-radius: calc(var(--radius-tile-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--tone-bg);
    color: var(--tone-fg);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--tone-fg) 18%, transparent);
    font-weight: var(--weight-semibold);
    line-height: 1;
  }
  .mono--sm {
    font-size: var(--text-micro);
  }
  .mono--lg {
    width: var(--tile-md);
    height: var(--tile-md);
    font-size: var(--text-body);
    border-radius: calc(var(--radius-tile-md) * var(--corner-scale));
  }
  .mono--md {
    font-size: var(--text-caption);
  }
</style>
