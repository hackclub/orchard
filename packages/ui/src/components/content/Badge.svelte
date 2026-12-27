<script lang="ts">
  import type { BadgeProps } from '../../contracts';

  let {
    tone = 'neutral',
    size = 'md',
    tooltip = undefined,
    class: className = '',
    children
  }: BadgeProps = $props();
</script>

<span class="ui-badge ui-badge--{tone} ui-badge--{size} {className}" title={tooltip}
  ><span class="ui-badge-text">{@render children()}</span></span
>

<style>
  .ui-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    max-width: 100%;
    min-width: 0;
    height: 1.25rem;
    padding: 0 0.375rem;
    border-radius: calc(var(--radius-mark) * var(--corner-scale));
    corner-shape: var(--corner);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-box: trim-both cap alphabetic;
  }
  .ui-badge--sm {
    height: 1rem;
    padding: 0 0.25rem;
    border-radius: calc(var(--radius-mark-sm) * var(--corner-scale));
  }
  .ui-badge-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .ui-badge-text > :global(svg) {
    display: inline-block;
    vertical-align: middle;
  }
  .ui-badge--neutral {
    background: var(--bg-active);
    color: var(--text-muted);
  }
  .ui-badge--accent {
    background: var(--accent-2);
    color: var(--accent-9);
  }
  .ui-badge--success {
    background: var(--green-2);
    color: var(--green-9);
  }
  .ui-badge--warning {
    background: var(--amber-2);
    color: var(--amber-9);
  }
  .ui-badge--error {
    background: var(--red-2);
    color: var(--red-9);
  }
  .ui-badge--info {
    background: var(--blue-2);
    color: var(--blue-9);
  }
</style>
