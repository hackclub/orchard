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

<span class="badge badge--{tone} badge--{size} {className}" title={tooltip}
  ><span class="badge-text">{@render children()}</span></span
>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    max-width: 100%;
    min-width: 0;
    height: 1.25rem;
    padding: 0 0.375rem;
    border-radius: calc(0.375rem * var(--corner-scale));
    corner-shape: var(--corner);
    font-size: var(--text-caption);
    font-weight: var(--weight-medium);
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    text-box: trim-both cap alphabetic;
  }
  .badge--sm {
    height: 1rem;
    padding: 0 0.25rem;
    border-radius: calc(0.25rem * var(--corner-scale));
  }
  .badge-text {
    min-width: 0;
    overflow-x: clip;
    text-overflow: ellipsis;
  }
  .badge-text > :global(svg) {
    display: inline-block;
    vertical-align: middle;
  }
  .badge--neutral {
    background: var(--bg-active);
    color: var(--text-muted);
  }
  .badge--accent {
    background: var(--accent-3);
    color: var(--accent-9);
  }
  .badge--success {
    background: var(--green-3);
    color: var(--green-9);
  }
  .badge--warning {
    background: var(--amber-3);
    color: var(--amber-9);
  }
  .badge--error {
    background: var(--red-3);
    color: var(--red-9);
  }
  .badge--info {
    background: var(--blue-3);
    color: var(--blue-9);
  }
</style>
