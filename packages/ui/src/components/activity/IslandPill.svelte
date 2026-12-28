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
    gap: var(--gap-related);
    width: 100%;
    height: 2.25rem;
    padding: 0 var(--space-3);
    border: none;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--elev-1);
    color: var(--island-fg);
    font: inherit;
    font-variation-settings: 'ROND' var(--rond);
    text-align: left;
    cursor: pointer;
  }
  .pill--warn {
    --island-tone: var(--status-warning);
  }
  .pill--bad {
    --island-tone: var(--status-error);
  }
</style>
