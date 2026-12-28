<script lang="ts">
  import { LETTER_HUES, hueOf } from './hue';
  import { initial } from '../navigation/initial';
  import type { MonogramProps } from './types';

  let { name, size = 'md' }: MonogramProps = $props();

  const hue = $derived(hueOf(name, LETTER_HUES));
  const letter = $derived(initial(name));
</script>

<span class="mono mono--{size}" style:--tone-bg="var(--{hue}-3)" style:--tone-fg="var(--{hue}-9)"
  >{letter}</span
>

<style>
  .mono {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--tone-bg);
    color: var(--tone-fg);
    box-shadow: inset 0 0 0 0.5px color-mix(in oklab, var(--tone-fg) 18%, transparent);
    font-weight: var(--weight-semibold);
    line-height: 1;
  }
  .mono--sm {
    width: 1.125rem;
    height: 1.125rem;
    font-size: 0.625rem;
    border-radius: calc(var(--radius-mark-sm) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .mono--lg {
    width: 2rem;
    height: 2rem;
    font-size: var(--text-body);
    border-radius: calc(var(--radius-control) * var(--corner-scale));
    corner-shape: var(--corner);
  }
  .mono--md {
    width: 1.5rem;
    height: 1.5rem;
    font-size: var(--text-caption);
  }
</style>
