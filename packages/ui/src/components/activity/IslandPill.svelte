<script lang="ts">
  import { lift } from '../../motion/index';
  import type { IslandPillProps } from './types';

  let {
    tone = 'ok',
    label,
    expanded = false,
    element = $bindable(),
    onclick,
    children
  }: IslandPillProps = $props();
</script>

<button
  bind:this={element}
  type="button"
  class="pill pill--{tone}"
  aria-label={label}
  aria-expanded={expanded}
  {onclick}
  {@attach lift('row')}
>
  {@render children()}
</button>

<style>
  .pill {
    --island-fg: var(--text-default);
    --island-muted: var(--text-muted);
    --island-faint: var(--text-faint);
    --island-rule: var(--border-default);
    --island-ok: var(--status-success);
    --island-tone: var(--text-default);
    display: flex;
    align-items: center;
    gap: calc(var(--space-5) / 2);
    width: 100%;
    height: 2.25rem;
    padding: 0 calc(var(--space-1) * 3.5) 0 var(--space-3);
    border: none;
    border-radius: var(--radius-control-lg);
    corner-shape: var(--corner-capsule);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    color: var(--island-fg);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: left;
    cursor: pointer;
    --motion-also: background-color var(--fade-color) var(--curve-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .pill:hover {
      background: color-mix(in oklab, var(--neutral-10) 3%, var(--bg-surface));
    }
  }
  .pill--warn {
    --island-tone: var(--status-warning);
  }
  .pill--bad {
    --island-tone: var(--status-error);
  }
</style>
